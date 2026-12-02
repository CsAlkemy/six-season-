"use client";

import { usePathname } from "next/navigation";

import { switchLang } from "@/lib/paths";
import type { Lang } from "@/lib/types";

const NAME: Record<Lang, string> = { bn: "বাংলা", en: "English" };

/**
 * The header's switch to the same page in the other language: "বাংলা" on English pages, "English" on Bangla ones. A
 * plain link, so search follows it too; clicking it carries the address's ?size= and the like across.
 */
export function LangSwitch({ lang }: { lang: Lang }) {
  const to: Lang = lang === "bn" ? "en" : "bn";
  const href = switchLang(usePathname() ?? "/", to);
  return (
    <a
      href={href}
      hrefLang={to}
      lang={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        window.location.assign(href + window.location.search + window.location.hash);
      }}
      className="grid h-10 place-items-center rounded-full border border-border-strong px-3 text-label-md text-fg-primary transition-colors hover:bg-muted hover:text-fg-brand max-sm:px-2.5"
    >
      {NAME[to]}
    </a>
  );
}
