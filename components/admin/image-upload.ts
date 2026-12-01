import { uploadImage } from "@/app/admin/actions";

import { toWebp } from "../media-upload";

type Folder = "products" | "home" | "blog";

/** Longest side kept: the home page's banner spans the page, so it keeps more than a product or post photo. */
const MAX_SIDE: Record<Folder, number> = { products: 1400, blog: 1400, home: 2400 };

/** Resizes then uploads; resolves to the public URL and the size it was saved at, or an error message. `maxSide` is for a photo shown small (a customer's face). */
export async function uploadPhoto(file: File, folder: Folder, maxSide = MAX_SIDE[folder]): Promise<{ url: string; width: number; height: number } | { error: string }> {
  const { file: webp, width, height } = await toWebp(file, maxSide);
  const form = new FormData();
  form.set("file", webp);
  form.set("folder", folder);
  const result = await uploadImage(form);
  return "url" in result ? { ...result, width, height } : result;
}
