import { MAX_VIDEO_MB } from "@/lib/testimonials";

import { sendVideo, type VideoProblem } from "../media-upload";

import { uploadPhoto } from "./image-upload";

/** app/api/admin/upload/route.ts: admins only, into the home folder. */
const TARGET = {
  endpoint: "/api/admin/upload",
  folder: "home",
  cover: async (frame: File) => {
    const r = await uploadPhoto(frame, "home", 1080);
    return "url" in r ? r.url : null;
  },
};

const SAY: Record<VideoProblem, string> = {
  type: "Choose an MP4, MOV or WebM video.",
  big: `That video is over ${MAX_VIDEO_MB} MB. Trim it, or send it at a lower quality.`,
  play: "This browser can't play that video. Save it as an MP4 and try again.",
  noPicture: "That file has no picture. Choose a video.",
  off: "Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to upload videos.",
  wait: "Too many uploads just now. Try again in a minute.",
  upload: "Couldn't upload. Check the connection and try again.",
};

/** A customer's video for the home page, sent from the admin. Resolves to its URL and its cover's, or an error message. */
export async function uploadVideo(file: File, onProgress: (percent: number) => void): Promise<{ video: string; poster: string | null } | { error: string }> {
  const r = await sendVideo(TARGET, file, onProgress);
  return "problem" in r ? { error: r.message || SAY[r.problem] } : r;
}
