import { randomBytes } from "node:crypto";

import { deleteImages, deleteJson, listKeys, readAllJson, readJson, writeJson } from "./blob";
import { loadOrder, orderIdsByNo } from "./data";
import { phoneHint } from "./reviews";
import type { FeedbackSubmission, OrderStatus } from "./types";

/**
 * Feedback customers send from the public page (/feedback), one file each in feedback/, until the admin approves it
 * into the home page's carousel or rejects it (Admin › Feedback). Their photos and videos go to feedback-media/,
 * outside the folders the image resizer serves (next.config.ts), so nothing a stranger uploads is shown or resized
 * before the admin has seen it.
 */

const FOLDER = "feedback/";
const MAX = 500;
const pathOf = (id: string) => `${FOLDER}${id}.json`;

/** Where the public page's uploads go: a Blob folder, or the start of a file name in public/local-uploads. */
export const MEDIA_FOLDER = "feedback-media";

/** An upload from the public page, and nothing else: in feedback-media/ in a Blob store, or locally in development. */
export const isFeedbackMedia = (url: unknown): url is string =>
  typeof url === "string" && /^(https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/feedback-media\/[\w.-]+|\/local-uploads\/feedback-media-[\w.-]+)$/.test(url);

/** Newest first in key order, and unguessable. */
export const newFeedbackId = () => `${String(1e13 - Date.now()).padStart(13, "0")}-${randomBytes(4).toString("hex")}`;
export const isFeedbackId = (id: unknown): id is string => typeof id === "string" && /^\d{13}-[0-9a-f]{8}$/.test(id);

export const loadFeedback = (id: string) => readJson<FeedbackSubmission>(pathOf(id));
export const saveFeedback = (feedback: FeedbackSubmission) => writeJson(pathOf(feedback.id), feedback);

/** What's waiting, newest first. */
export const listFeedback = async () => (await readAllJson<FeedbackSubmission>(FOLDER, MAX)).items;

/** How many are waiting, for the admin's menu, without opening them. */
export const countFeedback = async () => (await listKeys(FOLDER, MAX)).length;

export const feedbackMedia = (feedback: FeedbackSubmission) => [feedback.avatar, feedback.video, feedback.poster].filter((url): url is string => Boolean(url));

/** Takes it off the list, and deletes its photo and video unless they've been copied to the home page first. */
export async function removeFeedback(feedback: FeedbackSubmission): Promise<void> {
  await deleteJson(pathOf(feedback.id));
  await deleteImages(feedbackMedia(feedback).filter(isFeedbackMedia));
}

/** The order a customer named, for the admin to compare: whose it is and how far it got. */
export type OrderCheck = { found: false } | { found: true; status: OrderStatus; name: string; phone: string };

export async function checkOrder(no: string): Promise<OrderCheck | null> {
  if (!no) return null;
  try {
    const orders = await Promise.all((await orderIdsByNo(no)).map((id) => loadOrder(id).catch(() => null)));
    const order = orders.find((o) => o?.no === no);
    return order ? { found: true, status: order.status, name: order.customer.name, phone: phoneHint(order.customer.phone) } : { found: false };
  } catch {
    return null;
  }
}
