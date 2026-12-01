import { upload } from "@vercel/blob/client";

import { MAX_VIDEO_BYTES, VIDEO_TYPES } from "@/lib/testimonials";

/**
 * Photos and videos sent from the browser, shared by the admin (components/admin/image-upload.ts, video-upload.ts)
 * and the public feedback page (components/feedback-form.tsx). Each says where its files go.
 */

/** Shrinks a photo to WebP in the browser, so uploads are small and the store stays fast. */
export async function toWebp(file: File, maxSide: number): Promise<{ file: File; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  return { file: blob ? new File([blob], "photo.webp", { type: "image/webp" }) : file, width: canvas.width, height: canvas.height };
}

/** Why a video didn't go: each caller words it for its own reader. */
export type VideoProblem = "type" | "big" | "play" | "noPicture" | "off" | "wait" | "upload";

class VideoError extends Error {
  constructor(
    readonly problem: VideoProblem,
    message = "",
  ) {
    super(message);
  }
}

const EXTENSION: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
/** Bigger than this goes up in parts, each retried on its own, so a weak connection doesn't start over. */
const MULTIPART_FROM = 20 * 1024 * 1024;

/**
 * A frame about a second in, as a JPEG for the cover, which also proves this browser can play the file. Resolves to
 * null when the browser plays it but won't hand over a frame in time (some phones); the video then shows its own.
 */
function grabFrame(file: File): Promise<File | null> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let done = false;
    const finish = (settle: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      settle();
    };
    const timer = setTimeout(() => finish(() => resolve(null)), 15_000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = () => finish(() => reject(new VideoError("play")));
    video.onloadedmetadata = () => {
      if (!video.videoWidth) return finish(() => reject(new VideoError("noPicture")));
      video.currentTime = Math.min(1, (video.duration || 0) / 4);
    };
    video.onseeked = () => {
      const scale = Math.min(1, 1080 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      try {
        canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
      } catch {
        return finish(() => resolve(null));
      }
      canvas.toBlob((blob) => finish(() => resolve(blob ? new File([blob], "cover.jpg", { type: "image/jpeg" }) : null)), "image/jpeg", 0.9);
    };
    video.src = url;
  });
}

/** Where each route sends uploads (a Blob store, or the dev folder), asked once per page. */
const modes = new Map<string, Promise<string>>();
function uploadMode(endpoint: string): Promise<string> {
  const known = modes.get(endpoint);
  if (known) return known;
  const asked = fetch(endpoint)
    .then((res) => res.json() as Promise<{ mode?: string; error?: string }>)
    .then((body) => {
      if (!body.mode) throw new VideoError("upload", body.error);
      return body.mode;
    })
    .catch((error) => {
      modes.delete(endpoint);
      throw error instanceof VideoError ? error : new VideoError("upload");
    });
  modes.set(endpoint, asked);
  return asked;
}

/** The development path: the file itself to the route, over XHR because fetch can't report how much has gone. */
function postToRoute(endpoint: string, file: File, onProgress: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (body.url) resolve(body.url);
        else reject(new VideoError(xhr.status === 429 ? "wait" : "upload", body.error));
      } catch {
        reject(new VideoError("upload"));
      }
    };
    xhr.onerror = () => reject(new VideoError("upload"));
    const form = new FormData();
    form.set("file", file);
    xhr.send(form);
  });
}

export interface VideoTarget {
  /** The route that hands out one-time upload tokens (and takes the file itself in development). */
  endpoint: string;
  /** The Blob folder the route lets videos into. */
  folder: string;
  /** Uploads the cover frame; resolves to its URL, or null when it couldn't. */
  cover: (frame: File) => Promise<string | null>;
}

/**
 * A video, checked, its cover taken, then sent with its progress reported. With a Blob store it goes straight there
 * from the browser, past the 4 MB a server action takes. Resolves to the video's URL and its cover's (null without
 * one), or the problem, with the route's own words when it gave any.
 */
export async function sendVideo(target: VideoTarget, file: File, onProgress: (percent: number) => void): Promise<{ video: string; poster: string | null } | { problem: VideoProblem; message: string }> {
  if (!VIDEO_TYPES.includes(file.type)) return { problem: "type", message: "" };
  if (file.size > MAX_VIDEO_BYTES) return { problem: "big", message: "" };
  try {
    const frame = await grabFrame(file);
    const where = await uploadMode(target.endpoint);
    if (where === "off") return { problem: "off", message: "" };
    const video =
      where === "blob"
        ? (
            await upload(`${target.folder}/video.${EXTENSION[file.type]}`, file, {
              access: "public",
              handleUploadUrl: target.endpoint,
              contentType: file.type,
              multipart: file.size > MULTIPART_FROM,
              onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
            })
          ).url
        : await postToRoute(target.endpoint, file, onProgress);
    const poster = frame ? await target.cover(frame).catch(() => null) : null;
    return { video, poster };
  } catch (error) {
    return error instanceof VideoError ? { problem: error.problem, message: error.message } : { problem: "upload", message: "" };
  }
}
