import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { copy, del, get, list, put } from "@vercel/blob";

const hasToken = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/**
 * Without a Blob token, `next dev` keeps everything in `.local-blob/` (JSON) and `public/local-uploads/` (photos),
 * both git-ignored, so the store and the admin work end to end on a laptop. Production never takes this path.
 */
const useLocal = () => !hasToken() && process.env.NODE_ENV !== "production";
const LOCAL_DIR = path.join(process.cwd(), ".local-blob");
const UPLOADS_DIR = path.join(process.cwd(), "public", "local-uploads");
const localFile = (pathname: string) => path.join(LOCAL_DIR, pathname);

/** True when saves can land somewhere: a Blob store, or the local folder in development. */
export const hasBlob = () => hasToken() || useLocal();

/** Where an upload goes: the Blob store, the local folder in development, or nowhere until a store is connected. */
export const uploadMode = (): "blob" | "local" | "off" => (hasToken() ? "blob" : useLocal() ? "local" : "off");

/** File endings by type, where the type's own name isn't one (a phone's .mov is video/quicktime). */
const EXTENSION: Record<string, string> = { "video/quicktime": "mov" };

/** Latest content from origin, skipping the CDN, or null when it doesn't exist yet. */
export async function readJson<T>(pathname: string): Promise<T | null> {
  if (useLocal()) {
    try {
      return JSON.parse(await readFile(localFile(pathname), "utf8")) as T;
    } catch {
      return null;
    }
  }
  if (!hasToken()) return null;
  const res = await get(pathname, { access: "public", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  return (await new Response(res.stream).json()) as T;
}

export async function writeJson(pathname: string, data: unknown): Promise<void> {
  if (useLocal()) {
    await mkdir(path.dirname(localFile(pathname)), { recursive: true });
    await writeFile(localFile(pathname), JSON.stringify(data));
    return;
  }
  if (!hasToken()) throw new Error("Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to save changes.");
  await put(pathname, JSON.stringify(data), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

/** Deletes one JSON file; nothing happens when it's already gone. */
export async function deleteJson(pathname: string): Promise<void> {
  if (useLocal()) {
    await unlink(localFile(pathname)).catch(() => {});
    return;
  }
  if (!hasToken()) throw new Error("Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to save changes.");
  await del(pathname);
}

/**
 * Every JSON blob under `prefix`, in key order. The upload time in the query string makes each
 * version its own CDN entry, so an overwritten blob is never served stale and repeat reads stay cached.
 */
export async function readAllJson<T>(prefix: string, limit: number, cursor?: string) {
  if (useLocal()) {
    const dir = localFile(prefix);
    const names = (await readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith(".json")).sort();
    const start = Number(cursor) || 0;
    const page = names.slice(start, start + limit);
    const items = await Promise.all(page.map(async (name) => JSON.parse(await readFile(path.join(dir, name), "utf8")) as T));
    return { items, cursor: start + limit < names.length ? String(start + limit) : undefined };
  }
  if (!hasToken()) return { items: [] as T[], cursor: undefined };
  const page = await list({ prefix, limit, cursor });
  const items = await Promise.all(
    page.blobs.map(async (blob) => {
      const res = await fetch(`${blob.url}?v=${blob.uploadedAt.getTime()}`);
      return (await res.json()) as T;
    }),
  );
  return { items, cursor: page.hasMore ? page.cursor : undefined };
}

/**
 * Every JSON file directly in a folder, not in the folders inside it (customers/ holds each customer's file, and a
 * folder of order pointers for each). Read a few dozen at a time.
 */
export async function readFolderJson<T>(folder: string, max = 5000): Promise<T[]> {
  const read = async (names: string[], load: (name: string) => Promise<T>) => {
    const out: T[] = [];
    for (let i = 0; i < names.length; i += 40) out.push(...(await Promise.all(names.slice(i, i + 40).map((n) => load(n).catch(() => null)))).filter((v): v is Awaited<T> => v !== null));
    return out;
  };
  if (useLocal()) {
    const dir = localFile(folder);
    const names = (await readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith(".json")).slice(0, max);
    return read(names, async (n) => JSON.parse(await readFile(path.join(dir, n), "utf8")) as T);
  }
  if (!hasToken()) return [];
  const urls = new Map<string, string>();
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: folder, mode: "folded", limit: 1000, cursor });
    for (const blob of page.blobs) if (blob.pathname.endsWith(".json")) urls.set(blob.pathname, `${blob.url}?v=${blob.uploadedAt.getTime()}`);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && urls.size < max);
  return read([...urls.values()].slice(0, max), async (url) => (await (await fetch(url)).json()) as T);
}

/** The pathnames under `prefix` (a folder, or the start of a file name), in key order, without reading the files. */
export async function listKeys(prefix: string, max = 1000): Promise<string[]> {
  if (useLocal()) {
    const folder = prefix.slice(0, prefix.lastIndexOf("/") + 1);
    const start = prefix.slice(folder.length);
    const names = await readdir(localFile(folder)).catch(() => [] as string[]);
    return names.filter((n) => n.startsWith(start) && n.endsWith(".json")).sort().slice(0, max).map((n) => folder + n);
  }
  if (!hasToken()) return [];
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, limit: 1000, cursor });
    keys.push(...page.blobs.map((blob) => blob.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && keys.length < max);
  return keys.slice(0, max);
}

/** Stores a photo or a video and returns the URL the store shows it from. */
export async function putFile(folder: string, file: File): Promise<string> {
  const ext = EXTENSION[file.type] ?? ((file.type.split("/")[1] ?? "jpg").replace(/[^a-z0-9]/g, "") || "jpg");
  if (useLocal()) {
    await mkdir(UPLOADS_DIR, { recursive: true });
    const name = `${folder}-${randomUUID().slice(0, 8)}.${ext}`;
    await writeFile(path.join(UPLOADS_DIR, name), Buffer.from(await file.arrayBuffer()));
    return `/local-uploads/${name}`;
  }
  if (!hasToken()) throw new Error("Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to upload photos.");
  return (await put(`${folder}/photo.${ext}`, file, { access: "public", addRandomSuffix: true, contentType: file.type })).url;
}

/** Types by file ending, for a copy: Blob doesn't carry the original's over. */
const TYPE_OF: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", avif: "image/avif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };

/**
 * A copy of an upload in another folder, under the same random name, and its URL: a customer's photo or video moves
 * from feedback-media/ to home/ once the admin approves it. The original stays until the caller deletes it.
 */
export async function copyUpload(url: string, folder: string): Promise<string> {
  if (url.startsWith("/local-uploads/")) {
    const name = path.basename(url);
    const next = `${folder}-${randomUUID().slice(0, 8)}${path.extname(name)}`;
    await copyFile(path.join(UPLOADS_DIR, name), path.join(UPLOADS_DIR, next));
    return `/local-uploads/${next}`;
  }
  if (!hasToken()) throw new Error("Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to save changes.");
  const name = path.posix.basename(new URL(url).pathname);
  const contentType = TYPE_OF[path.extname(name).slice(1).toLowerCase()];
  return (await copy(url, `${folder}/${name}`, { access: "public", addRandomSuffix: false, ...(contentType && { contentType }) })).url;
}

/** Removes photos and videos nothing uses any more. The bundled stand-ins under /images aren't uploads and stay. */
export async function deleteImages(urls: string[]): Promise<void> {
  await Promise.all(
    urls.map(async (url) => {
      try {
        if (url.startsWith("/local-uploads/")) await unlink(path.join(UPLOADS_DIR, path.basename(url)));
        else if (url.startsWith("https://") && hasToken()) await del(url);
      } catch {}
    }),
  );
}
