import type { Lang } from "./types";

/**
 * A store page's address in a language. English is the store's own and has no prefix (/p/ghee); Bangla starts with
 * /bn (/bn/p/ghee, and /bn for the home page). Safe in the browser: client components build their links with it too.
 * Paths outside the store (/admin, /api, /feeds, /r) and full URLs pass through.
 */
export function pathIn(lang: Lang, path: string): string {
  if (lang === "en" || !path.startsWith("/") || /^\/(?:admin|api|feeds|r)(?:[/?#]|$)/.test(path)) return path;
  if (path === "/bn" || path.startsWith("/bn/") || path.startsWith("/bn?") || path.startsWith("/bn#")) return path;
  return path === "/" ? "/bn" : /^\/[?#]/.test(path) ? `/bn${path.slice(1)}` : `/bn${path}`;
}

/** The language an address is in: Bangla under /bn, English otherwise. */
export const langOfPath = (pathname: string): Lang => (pathname === "/bn" || pathname.startsWith("/bn/") ? "bn" : "en");

/**
 * The same page in another language, for the header's language switch: /bn/p/ghee ↔ /p/ghee. Takes the address as the
 * visitor sees it, or as the page was built (/en/p/ghee, which proxy.ts serves at /p/ghee).
 */
export function switchLang(pathname: string, to: Lang): string {
  const bare = /^\/(?:bn|en)(?=\/|$)/.test(pathname) ? pathname.slice(3) || "/" : pathname;
  return pathIn(to, bare);
}
