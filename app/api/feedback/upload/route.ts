import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

import { putFile, uploadMode } from "@/lib/blob";
import { MEDIA_FOLDER } from "@/lib/feedback";
import { MAX_VIDEO_BYTES, MAX_VIDEO_MB, VIDEO_TYPES } from "@/lib/testimonials";
import { clientIp, withinLimit } from "@/lib/throttle";

/**
 * Videos from the public feedback page (components/feedback-form.tsx), like the admin's (app/api/admin/upload) but
 * open to anyone: so each visitor gets a few an hour, and only into feedback-media/, which the store doesn't show until
 * the admin approves the feedback. With a Blob store the browser sends the video straight there with a one-time token;
 * in development the file itself comes here. GET says which of the two.
 */

const VIDEOS_PER_HOUR = 6;
const HOUR = 3_600_000;
const PATHNAME = new RegExp(`^${MEDIA_FOLDER}/video\\.(mp4|webm|mov)$`);

const allowed = async () => withinLimit("feedback-video", await clientIp(), VIDEOS_PER_HOUR, HOUR);

export async function GET() {
  return Response.json({ mode: uploadMode() });
}

export async function POST(request: Request) {
  const mode = uploadMode();

  if (mode === "blob") {
    try {
      const body = (await request.json()) as HandleUploadBody;
      const result = await handleUpload({
        body,
        request,
        onBeforeGenerateToken: async (pathname) => {
          if (!PATHNAME.test(pathname)) throw new Error("Videos go in the feedback folder.");
          if (!(await allowed())) throw new Error("wait");
          return { allowedContentTypes: VIDEO_TYPES, maximumSizeInBytes: MAX_VIDEO_BYTES, addRandomSuffix: true };
        },
      });
      return Response.json(result);
    } catch (error) {
      const wait = error instanceof Error && error.message === "wait";
      return Response.json({ error: wait ? "wait" : "Couldn't upload." }, { status: wait ? 429 : 400 });
    }
  }

  if (mode === "local") {
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File) || !VIDEO_TYPES.includes(file.type) || file.size > MAX_VIDEO_BYTES) {
      return Response.json({ error: `Upload an MP4, MOV or WebM video under ${MAX_VIDEO_MB} MB.` }, { status: 400 });
    }
    if (!(await allowed())) return Response.json({ error: "wait" }, { status: 429 });
    return Response.json({ url: await putFile(MEDIA_FOLDER, file) });
  }

  return Response.json({ error: "Uploads aren't available right now." }, { status: 503 });
}
