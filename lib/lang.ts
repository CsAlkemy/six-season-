import { notFound } from "next/navigation";

import { type Lang, STORE_LANG, STORE_LANGS } from "./types";

/**
 * The address's language, or a 404 for any other. Every store page starts with it, from its [lang] parameter: English
 * pages get "en" from proxy.ts, which serves /p/ghee from /en/p/ghee; Bangla ones are at /bn/… as they are.
 */
export function langOf(raw: string): Lang {
  if (!STORE_LANGS.includes(raw as Lang)) notFound();
  return raw as Lang;
}

/**
 * For the store layout only: the address's language, or the store's for any other. The layout doesn't 404 itself (it
 * owns <html>, so nothing could show a 404 around it); every page under it calls langOf, and not-found.tsx shows the
 * 404 inside the store's header and footer.
 */
export const shellLang = (raw: string): Lang => (STORE_LANGS.includes(raw as Lang) ? (raw as Lang) : STORE_LANG);
