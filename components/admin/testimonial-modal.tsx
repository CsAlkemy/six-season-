"use client";

import { useRef, useState } from "react";

import { discardUploads } from "@/app/admin/actions";
import { normalizeOrderNo } from "@/lib/orders";
import { MAX_TESTIMONIAL_TEXT, MAX_VIDEO_MB } from "@/lib/testimonials";
import type { Testimonial } from "@/lib/types";

import { toast, Modal } from "./controls";
import { Input, TextArea } from "./fields";
import { uploadPhoto } from "./image-upload";
import { Avatar, Button, Callout, cn, FormField, Icon } from "./ui";
import { uploadVideo } from "./video-upload";

/** A new card: the admin is adding feedback they've already checked. It gets its id from the save action. */
export const blankTestimonial = (): Testimonial => ({ id: "", enabled: true, kind: "text", name: "", role: "", avatar: null, text: "", video: null, poster: null, orderNo: "" });

/**
 * One customer's feedback: written or a video, their name and profession, and their photo. Photos and videos upload
 * as they're picked; ones that end up unused when the dialog closes (cancelled, replaced, or the kind switched) are
 * deleted again, since a video is too big to leave lying in storage. Also edits feedback from the public page before
 * it's approved (components/admin/feedback-table.tsx). `onApply` may be async: the dialog waits, and stays open if it
 * resolves to false.
 */
export function TestimonialModal({ item, title, description, applyLabel, onCancel, onApply }: { item: Testimonial; title: string; description?: string; applyLabel: string; onCancel: () => void; onApply: (item: Testimonial) => void | boolean | Promise<boolean> }) {
  const [f, setF] = useState(item);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"photo" | "video" | "apply" | null>(null);
  const [progress, setProgress] = useState(0);
  const fresh = useRef(new Set<string>());
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Testimonial>) => setF((prev) => ({ ...prev, ...patch }));
  const video = f.kind === "video";

  const discard = (urls: string[]) => {
    if (urls.length) void discardUploads(urls).catch(() => {});
  };
  const cancel = () => {
    discard([...fresh.current]);
    onCancel();
  };
  const apply = async () => {
    if (!f.name.trim() || !f.role.trim()) return setError("Add their name and what they do.");
    if (!video && !f.text.trim()) return setError("Add their words.");
    if (video && !f.video) return setError("Upload their video.");
    const orderNo = f.orderNo?.trim() ? normalizeOrderNo(f.orderNo) : "";
    if (orderNo === null) return setError("That isn't an order number. It looks like MT-261029-2565; leave it empty if there's none.");
    const done: Testimonial = video ? { ...f, orderNo, text: "" } : { ...f, orderNo, video: null, poster: null };
    setBusy("apply");
    const applied = await onApply(done);
    setBusy(null);
    if (applied === false) return;
    const kept = new Set([done.avatar, done.video, done.poster]);
    discard([...fresh.current].filter((url) => !kept.has(url)));
  };

  const pickPhoto = async (file: File) => {
    setBusy("photo");
    const r = await uploadPhoto(file, "home", 400);
    setBusy(null);
    if ("error" in r) return toast.error(r.error);
    fresh.current.add(r.url);
    set({ avatar: r.url });
  };
  const pickVideo = async (file: File) => {
    setError("");
    setProgress(0);
    setBusy("video");
    const r = await uploadVideo(file, setProgress);
    setBusy(null);
    if ("error" in r) return setError(r.error);
    fresh.current.add(r.video);
    if (r.poster) fresh.current.add(r.poster);
    set({ video: r.video, poster: r.poster });
  };

  return (
    <Modal
      open
      dismissible={!busy}
      onOpenChange={(o) => !o && cancel()}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" disabled={Boolean(busy)} onClick={cancel}>Cancel</Button>
          <Button loading={busy === "apply"} disabled={Boolean(busy)} onClick={() => void apply()}>{applyLabel}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div role="radiogroup" aria-label="Kind of feedback" className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1">
          {(["text", "video"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={f.kind === kind}
              disabled={Boolean(busy)}
              onClick={() => set({ kind })}
              className={cn("flex items-center justify-center gap-2 rounded-sm px-3 py-2 text-label-md transition-colors focus-visible:outline-2 focus-visible:outline-brand", f.kind === kind ? "bg-surface text-fg-primary shadow-card" : "text-fg-secondary hover:text-fg-primary")}
            >
              <Icon name={kind === "text" ? "messageQuote" : "play"} />
              {kind === "text" ? "Written" : "Video"}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" maxLength={60} value={f.name} onChange={(name) => set({ name })} placeholder="Nusrat Jahan" />
          <Input label="Profession" maxLength={60} value={f.role} onChange={(role) => set({ role })} placeholder="Teacher, Rajshahi" />
        </div>

        <Input label="Order number (optional)" maxLength={20} value={f.orderNo ?? ""} onChange={(orderNo) => set({ orderNo })} placeholder="MT-261029-2565" hint="The order it's about, so the table can show it came from a real buyer." />

        <FormField label="Photo (optional)" hint="Their face, with their permission. Without one, their initials show.">
          <div className="flex flex-wrap items-center gap-4">
            {f.avatar ? <img src={f.avatar} alt="" className="size-14 rounded-full object-cover" /> : <Avatar name={f.name} className="size-14" />}
            <Button variant="outline" size="sm" loading={busy === "photo"} disabled={busy !== null && busy !== "photo"} onClick={() => photoInput.current?.click()}>{f.avatar ? "Replace photo" : "+ Add photo"}</Button>
            {f.avatar && !busy && <Button variant="link" size="inline" className="text-fg-error" onClick={() => set({ avatar: null })}>Remove</Button>}
          </div>
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void pickPhoto(file);
          }} />
        </FormField>

        {video ? (
          <FormField label="Video" hint={`Filmed upright on a phone, under ${MAX_VIDEO_MB} MB; 30 to 60 seconds is plenty. MP4 plays on every phone (on an iPhone: Settings › Camera › Formats › Most Compatible). A frame from it becomes the cover.`}>
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative grid aspect-[9/16] w-20 shrink-0 place-items-center overflow-hidden rounded-md bg-neutral-900 text-fg-inverse/70">
                {f.poster ? (
                  <img src={f.poster} alt="" className="absolute inset-0 size-full object-cover" />
                ) : f.video ? (
                  <video src={`${f.video}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <Icon name="play" className="size-6" />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <Button variant="outline" size="sm" loading={busy === "video"} disabled={busy !== null && busy !== "video"} onClick={() => videoInput.current?.click()}>{f.video ? "Replace video" : "+ Upload video"}</Button>
                {busy === "video" && (
                  <div className="flex items-center gap-2">
                    <div role="progressbar" aria-label="Uploading video" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-36 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="text-caption text-fg-secondary tabular-nums">{progress}%</span>
                  </div>
                )}
              </div>
            </div>
            <input ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void pickVideo(file);
            }} />
          </FormField>
        ) : (
          <TextArea
            label="Their words"
            rows={4}
            maxLength={MAX_TESTIMONIAL_TEXT}
            value={f.text}
            onChange={(text) => set({ text })}
            hint={`As they wrote it, in Bangla or English. Shorter feedback is set bigger on the card. ${f.text.length}/${MAX_TESTIMONIAL_TEXT}`}
          />
        )}

        {error && <Callout tone="error">{error}</Callout>}
      </div>
    </Modal>
  );
}
