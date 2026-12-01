"use server";

import { putFile } from "@/lib/blob";
import { isFeedbackMedia, MEDIA_FOLDER, newFeedbackId, saveFeedback } from "@/lib/feedback";
import { notifyFeedback } from "@/lib/notify";
import { normalizeOrderNo } from "@/lib/orders";
import { MAX_FEEDBACK_LINE, MAX_FEEDBACK_PHOTO_BYTES, MAX_TESTIMONIAL_TEXT, MIN_FEEDBACK_TEXT } from "@/lib/testimonials";
import { clientIp, withinLimit } from "@/lib/throttle";
import type { FeedbackSubmission } from "@/lib/types";

/**
 * The public feedback page (/feedback): anyone can send feedback, so every step is limited per visitor and checked
 * again here. It waits in Admin › Feedback until the admin approves it into the home page's carousel.
 */

const HOUR = 3_600_000;
/** A photo and a video's cover per feedback, a few times over. */
const PHOTOS_PER_HOUR = 12;
const SENDS_PER_HOUR = 6;
const PHOTO_TYPES = ["image/webp", "image/jpeg", "image/png"];

export type FeedbackError = "errRequired" | "errTooLong" | "errFeedbackShort" | "errFeedbackVideo" | "errFeedbackOrder" | "errConsent" | "errFeedbackWait" | "errFeedbackPhoto" | "errFeedbackUpload" | "errFeedbackSave";

/** Their photo, or a video's cover, already shrunk to WebP in the browser. */
export async function uploadFeedbackPhoto(form: FormData): Promise<{ url: string } | { error: FeedbackError }> {
  const file = form.get("file");
  if (!(file instanceof File) || !PHOTO_TYPES.includes(file.type) || file.size > MAX_FEEDBACK_PHOTO_BYTES) return { error: "errFeedbackPhoto" };
  if (!(await withinLimit("feedback-photo", await clientIp(), PHOTOS_PER_HOUR, HOUR))) return { error: "errFeedbackWait" };
  try {
    return { url: await putFile(MEDIA_FOLDER, file) };
  } catch (error) {
    console.error("uploadFeedbackPhoto", error);
    return { error: "errFeedbackUpload" };
  }
}

export interface FeedbackInput {
  kind: "text" | "video";
  orderNo: string;
  name: string;
  role: string;
  text: string;
  avatar: string | null;
  video: string | null;
  poster: string | null;
  consent: boolean;
  /** Honeypot: people never see it, bots fill it. */
  website: string;
}

const line = (raw: unknown) => String(raw ?? "").replace(/\s+/g, " ").trim();
const media = (raw: unknown) => (isFeedbackMedia(raw) ? raw : null);

export async function submitFeedback(input: FeedbackInput): Promise<{ ok: true } | { ok: false; error: FeedbackError }> {
  // A bot gets the same answer as a person, and nothing is kept.
  if (String(input?.website ?? "")) return { ok: true };

  const kind = input?.kind === "video" ? "video" : "text";
  const name = line(input?.name);
  const role = line(input?.role);
  const text = String(input?.text ?? "").trim();
  const rawNo = line(input?.orderNo);
  const orderNo = rawNo ? normalizeOrderNo(rawNo) : "";
  const video = kind === "video" ? media(input?.video) : null;

  if (!name || !role) return { ok: false, error: "errRequired" };
  if (name.length > MAX_FEEDBACK_LINE || role.length > MAX_FEEDBACK_LINE) return { ok: false, error: "errTooLong" };
  if (orderNo === null) return { ok: false, error: "errFeedbackOrder" };
  if (kind === "text" && text.length < MIN_FEEDBACK_TEXT) return { ok: false, error: "errFeedbackShort" };
  if (kind === "text" && text.length > MAX_TESTIMONIAL_TEXT) return { ok: false, error: "errTooLong" };
  if (kind === "video" && !video) return { ok: false, error: "errFeedbackVideo" };
  if (!input?.consent) return { ok: false, error: "errConsent" };
  if (!(await withinLimit("feedback", await clientIp(), SENDS_PER_HOUR, HOUR))) return { ok: false, error: "errFeedbackWait" };

  const feedback: FeedbackSubmission = {
    id: newFeedbackId(),
    kind,
    name,
    role,
    avatar: media(input?.avatar),
    text: kind === "text" ? text : "",
    video,
    poster: kind === "video" ? media(input?.poster) : null,
    orderNo,
    createdAt: new Date().toISOString(),
  };
  try {
    await saveFeedback(feedback);
  } catch (error) {
    console.error("submitFeedback", error);
    return { ok: false, error: "errFeedbackSave" };
  }
  notifyFeedback(feedback);
  return { ok: true };
}
