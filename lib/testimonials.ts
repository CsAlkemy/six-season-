import type { Testimonial } from "./types";

/** The carousel keeps no more than this many, shown and hidden together (saveTestimonials). */
export const MAX_TESTIMONIALS = 30;
/** Kept short, so the words can be set big on the card (components/home/testimonials.tsx sizes them to fit). */
export const MAX_TESTIMONIAL_TEXT = 280;
/** Written feedback from the public page needs at least this much. */
export const MIN_FEEDBACK_TEXT = 10;
/** A name or a profession. */
export const MAX_FEEDBACK_LINE = 60;
/** A customer's photo or a video's cover, already shrunk to WebP in their browser. */
export const MAX_FEEDBACK_PHOTO_BYTES = 2 * 1024 * 1024;

/** What a phone records or a laptop exports; every browser plays MP4 (H.264). */
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const MAX_VIDEO_MB = 100;
export const MAX_VIDEO_BYTES = MAX_VIDEO_MB * 1024 * 1024;

/** The ones the home page shows: switched on, with a name, and with their words or their video. */
export const shownTestimonials = (list: Testimonial[]) => list.filter((t) => t.enabled && t.name && (t.kind === "video" ? t.video : t.text));

/** One or two letters for someone without a photo. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase())
    .join("")
    .slice(0, 2);
