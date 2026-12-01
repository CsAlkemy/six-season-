import type { ReactNode } from "react";

import type { BenefitIcon as Name } from "@/lib/types";

/**
 * The drawings for the Benefits section's round badges, outlined like the rest of the store's icons but finer, as they
 * show large. Several follow Lucide's shapes (ISC licence, lucide.dev).
 */
const PATHS: Record<Name, ReactNode> = {
  brain: (
    <>
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
      <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
      <path d="M17.6 6.5a3 3 0 0 0 .4-1.4M6 5.1a3 3 0 0 0 .4 1.4M3.5 10.9a4 4 0 0 1 .6-.4M19.9 10.5a4 4 0 0 1 .6.4M6 18a4 4 0 0 1-2-.5M20 17.5a4 4 0 0 1-2 .5" />
    </>
  ),
  heart: (
    <>
      <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
      <path d="M3.2 12h6.3l.5-1 2 4.5 2-7 1.5 3.5h5.3" />
    </>
  ),
  bone: <path d="M17 10c.7-.7 1.7 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .8.7 1.8 0 2.5l-7 7c-.7.7-1.7 0-2.5 0a2.5 2.5 0 0 0 0 5c.3 0 .5.2.5.5a2.5 2.5 0 1 0 5 0c0-.8-.7-1.8 0-2.5Z" />,
  eye: (
    <>
      <path d="M2.1 12.3a1 1 0 0 1 0-.7 10.8 10.8 0 0 1 19.8 0 1 1 0 0 1 0 .7 10.8 10.8 0 0 1-19.8 0" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  muscle: (
    <>
      <path d="M8.5 12h7" />
      <rect x="5.5" y="5" width="3" height="14" rx="1" />
      <rect x="15.5" y="5" width="3" height="14" rx="1" />
      <rect x="2.5" y="8.5" width="3" height="7" rx="1" />
      <rect x="18.5" y="8.5" width="3" height="7" rx="1" />
    </>
  ),
  gut: (
    <>
      <path d="M9 2.5v3.2c0 1.6-.8 2.6-2.2 3.4C5 10 4 11.6 4 14a6.5 6.5 0 0 0 6.5 6.5h1.8c4.5 0 7.7-2.9 7.7-6.8 0-2.6-1.7-4.3-3.9-4.3-1.9 0-3.1 1.2-3.6 2.6" />
      <path d="M12.5 12c-.4 1.3-1.6 2-3 2" />
      <path d="M15 2.5v2.3c0 1.2.6 2.2 1.6 2.9" />
    </>
  ),
  energy: <path d="M4 14a1 1 0 0 1-.8-1.6l9.9-10.2a.5.5 0 0 1 .9.5l-1.9 6A1 1 0 0 0 13 10h7a1 1 0 0 1 .8 1.6l-9.9 10.2a.5.5 0 0 1-.9-.5l1.9-6A1 1 0 0 0 11 14Z" />,
  vitamin: (
    <>
      <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
      <path d="m8.5 8.5 7 7" />
    </>
  ),
  shield: (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5Z" />,
  drop: (
    <>
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7Z" />
      <path d="M9 15.5a3 3 0 0 0 2.5 2.8" />
    </>
  ),
  taste: (
    <>
      <path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20" />
      <path d="M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3Zm0 0v7" />
    </>
  ),
  leaf: (
    <>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" />
      <path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12" />
    </>
  ),
  sprout: (
    <>
      <path d="M7 20h10M10 20c5.5-2.5.8-6.4 3-10" />
      <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8Z" />
      <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" />
    </>
  ),
  sparkle: (
    <>
      <path d="M9.9 15.5a2 2 0 0 0-1.4-1.4l-6.1-1.6a.5.5 0 0 1 0-1l6.1-1.6a2 2 0 0 0 1.4-1.4l1.6-6.1a.5.5 0 0 1 1 0l1.6 6.1a2 2 0 0 0 1.4 1.4l6.1 1.6a.5.5 0 0 1 0 1l-6.1 1.6a2 2 0 0 0-1.4 1.4l-1.6 6.1a.5.5 0 0 1-1 0Z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </>
  ),
  jar: (
    <>
      <rect x="7.5" y="2.5" width="9" height="3" rx="1" />
      <path d="M8 5.5c-1.7.6-2.5 1.8-2.5 3.5v10a2.5 2.5 0 0 0 2.5 2.5h8a2.5 2.5 0 0 0 2.5-2.5V9c0-1.7-.8-2.9-2.5-3.5" />
      <path d="M5.5 11h13M5.5 17h13" />
    </>
  ),
  egg: (
    <>
      <path d="M12 22c6.2 0 7.9-5.6 7.5-10C19.1 7.7 15.5 2 12 2S4.9 7.7 4.5 12c-.4 4.4 1.3 10 7.5 10Z" />
      <path d="M8.5 13.5a3.5 3.5 0 0 0 2.5 3.4" />
    </>
  ),
};

/** What the admin's picker calls each one. */
export const BENEFIT_ICON_LABEL: Record<Name, string> = {
  brain: "Brain",
  heart: "Heart",
  bone: "Bones",
  eye: "Eyes",
  muscle: "Muscle & strength",
  gut: "Digestion",
  energy: "Energy",
  vitamin: "Vitamins & minerals",
  shield: "Protection, purity",
  clock: "Lasting, keeps full",
  flame: "Cooking heat",
  drop: "Oil, fats",
  taste: "Taste, cooking",
  leaf: "Natural",
  sprout: "Growth, unrefined",
  sun: "Sunshine, fresh",
  sparkle: "Skin & hair",
  jar: "Keeps well",
  egg: "Egg",
};

export function BenefitIcon({ name, className = "size-8" }: { name: Name; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {PATHS[name] ?? PATHS.leaf}
    </svg>
  );
}
