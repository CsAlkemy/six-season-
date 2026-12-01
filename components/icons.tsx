/** The handful of icons the store needs, inline so no icon library ships. */
type IconProps = { className?: string };

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  viewBox: "0 0 24 24",
  "aria-hidden": true,
} as const;

export const BagIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M6 7h12l1 13H5L6 7Z" />
    <path d="M9 7a3 3 0 0 1 6 0" />
  </svg>
);

/** An opening quotation mark, filled. */
export const QuoteIcon = ({ className = "size-10" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M18 7h-3l-2 4v6h6v-6h-3l2-4Zm-8 0H7l-2 4v6h6v-6H8l2-4Z" />
  </svg>
);

/** A play triangle, filled, its corners softened. */
export const PlayIcon = ({ className = "size-6" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M7 5.2v13.6a1.2 1.2 0 0 0 1.8 1l11-6.8a1.2 1.2 0 0 0 0-2l-11-6.8A1.2 1.2 0 0 0 7 5.2Z" />
  </svg>
);

export const PlusIcon = ({ className = "size-4" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const MinusIcon = ({ className = "size-4" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M5 12h14" />
  </svg>
);

export const TrashIcon = ({ className = "size-4" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

export const CloseIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const ArrowRightIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const SearchIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

/** Filters: three sliders. */
export const FilterIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
    <circle cx="15" cy="6" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="17" cy="18" r="2" />
  </svg>
);

export const ChevronDownIcon = ({ className = "size-4" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const ShieldIcon =({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const PhoneIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
  </svg>
);

export const CheckIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m5 12 5 5L20 7" />
  </svg>
);

export const LeafIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" />
    <path d="M5 19 13 11" />
  </svg>
);

export const TruckIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" />
    <circle cx="7" cy="18" r="2" />
    <circle cx="17" cy="18" r="2" />
  </svg>
);

export const CashIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
);

/** An arrow turning back: returns and refunds. */
export const ReturnIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="m9 14-4-4 4-4" />
    <path d="M5 10h11a4 4 0 0 1 0 8h-1" />
  </svg>
);

/** Filled when `filled`, an outline otherwise; the review stars. */
export const StarIcon = ({ className = "size-5", filled = true }: IconProps & { filled?: boolean }) => (
  <svg {...base} fill={filled ? "currentColor" : "none"} strokeWidth={1.5} className={className}>
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
  </svg>
);

/** One small line drawing for each season, for the season picker. */
export const SEASON_ICON_PATHS = {
  // Sun in a hot sky
  grishma: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"],
  // Rain cloud
  barsha: ["M7 15a4 4 0 0 1-.6-7.96A5 5 0 0 1 16 7a3.5 3.5 0 0 1 1 6.9", "M8 18l-1 3M12 17l-1 3M16 18l-1 3"],
  // Kash plume on its stem
  sharat: ["M8 22c1-6 3-10 7-14", "M15 8c-1-2-1-4 1-6 1 2 1 4-1 6ZM15 8c2-1 4-1 5 1-2 1-4 0-5-1ZM12.5 12c-1.5-1.5-2-3.5-1-5.5 1.5 1.5 2 3.5 1 5.5ZM12.5 12c2 0 3.5 1 4 3-2 .5-3.5-1-4-3Z"],
  // A bowing ear of paddy
  hemanta: ["M6 22c1-7 4-12 10-15", "M16 7c1.5.5 2.5 2 2.5 3.5M14 9.5c1.5.5 2.5 2 2.5 3.5M12 12.5c1.5.5 2.5 2 2.5 3.5M17 5.5c1-.5 2.5 0 3 1"],
  // Morning fog with a low sun
  sheet: ["M7 11a5 5 0 0 1 10 0", "M3 14h18M5 17.5h14M8 21h8"],
  // Five-petalled shimul
  basanta: ["M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z", "M12 10c-2-2-2-5 0-7 2 2 2 5 0 7ZM14 11.5c1-2.6 3.6-4 6.3-3-1 2.6-3.6 4-6.3 3ZM13.2 14c2.8.4 4.7 2.6 4.4 5.4-2.8-.4-4.7-2.6-4.4-5.4ZM10.8 14c.3 2.8-1.6 5-4.4 5.4-.3-2.8 1.6-5 4.4-5.4ZM10 11.5c-2.7 1-5.3-.4-6.3-3 2.7-1 5.3.4 6.3 3Z"],
} as const;

export const SeasonIcon = ({ season, className = "size-5" }: IconProps & { season: keyof typeof SEASON_ICON_PATHS }) => (
  <svg {...base} strokeWidth={1.75} className={className}>
    {SEASON_ICON_PATHS[season].map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

export const UserIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

/** WhatsApp's logo (Simple Icons, CC0): filled, unlike the outlines above. */
export const WhatsAppIcon = ({ className = "size-5" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
  </svg>
);

/** The social pages' logos, drawn as outlines like the rest; TikTok's note is filled, as its own logo is. */
export const FacebookIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3Z" />
  </svg>
);

export const InstagramIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="2" y="2" width="20" height="20" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17.5 6.5h.01" />
  </svg>
);

export const YouTubeIcon = ({ className = "size-5" }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M2.5 17a24 24 0 0 1 0-10 2 2 0 0 1 1.4-1.4 50 50 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24 24 0 0 1 0 10 2 2 0 0 1-1.4 1.4 50 50 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
    <path d="m10 15 5-3-5-3Z" />
  </svg>
);

export const TikTokIcon = ({ className = "size-5" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07Z" />
  </svg>
);
