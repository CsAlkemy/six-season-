"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { type FeedbackError, submitFeedback, uploadFeedbackPhoto } from "@/app/(store)/[lang]/feedback/actions";
import { t } from "@/lib/i18n";
import { normalizeOrderNo } from "@/lib/orders";
import { initials, MAX_FEEDBACK_LINE, MAX_TESTIMONIAL_TEXT, MAX_VIDEO_BYTES, MAX_VIDEO_MB, MIN_FEEDBACK_TEXT, VIDEO_TYPES } from "@/lib/testimonials";
import type { Lang } from "@/lib/types";
import { pathIn } from "@/lib/paths";

import { CheckIcon, PlayIcon, QuoteIcon } from "./icons";
import { sendVideo, toWebp, type VideoProblem } from "./media-upload";

type Kind = "text" | "video";
type Field = "orderNo" | "name" | "role" | "text" | "video" | "photo" | "consent";

/** app/api/feedback/upload/route.ts, into feedback-media/ until the admin approves it. */
const VIDEO_ENDPOINT = "/api/feedback/upload";
const VIDEO_FOLDER = "feedback-media";

/** A file picked, shown from the phone itself until it's sent. */
function usePreview(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

/** A photo, shrunk in the browser, then sent: their face at 400px, a video's cover at 1080px. */
async function sendPhoto(file: File, maxSide: number): Promise<{ url: string } | { error: FeedbackError }> {
  try {
    const { file: webp } = await toWebp(file, maxSide);
    const form = new FormData();
    form.set("file", webp);
    return await uploadFeedbackPhoto(form);
  } catch {
    return { error: "errFeedbackPhoto" };
  }
}

const VIDEO_ERROR: Record<VideoProblem, FeedbackError | "errVideoType" | "errVideoBig" | "errVideoPlay"> = {
  type: "errVideoType",
  big: "errVideoBig",
  play: "errVideoPlay",
  noPicture: "errVideoPlay",
  off: "errFeedbackUpload",
  wait: "errFeedbackWait",
  upload: "errFeedbackUpload",
};

const smallButton = "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-4 text-label-md text-fg-primary transition-colors hover:border-border-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50";

/**
 * Feedback from anyone with the link (/feedback): written, or a short video, with their name, profession and an
 * optional photo and order number. Files are picked and previewed on the phone, and sent only when they press Send,
 * so a form left half-done leaves nothing behind. What was already sent is kept if the last step fails, so trying
 * again doesn't upload a video twice.
 */
export function FeedbackForm({ lang }: { lang: Lang }) {
  const d = t(lang);
  const id = useId();
  const [kind, setKind] = useState<Kind>("text");
  const [orderNo, setOrderNo] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [phase, setPhase] = useState<"idle" | "uploading" | "sending" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const sent = useRef<{ photo?: { file: File; url: string }; video?: { file: File; video: string; poster: string | null } }>({});
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const photoUrl = usePreview(photo);
  const videoUrl = usePreview(video);
  const busy = phase === "uploading" || phase === "sending";
  const say = (key: string) => (d[key as keyof typeof d] ?? d.errFeedbackSave).replace("{mb}", String(MAX_VIDEO_MB));

  const clear = (field: Field) => setErrors((prev) => ({ ...prev, [field]: undefined }));

  const pickVideo = (file: File) => {
    clear("video");
    if (!VIDEO_TYPES.includes(file.type)) return setErrors((prev) => ({ ...prev, video: say("errVideoType") }));
    if (file.size > MAX_VIDEO_BYTES) return setErrors((prev) => ({ ...prev, video: say("errVideoBig") }));
    setVideo(file);
  };

  const check = (): Partial<Record<Field, string>> => {
    const found: Partial<Record<Field, string>> = {};
    if (orderNo.trim() && !normalizeOrderNo(orderNo)) found.orderNo = d.errFeedbackOrder;
    if (!name.trim()) found.name = d.errRequired;
    if (!role.trim()) found.role = d.errRequired;
    if (kind === "text" && text.trim().length < MIN_FEEDBACK_TEXT) found.text = text.trim() ? d.errFeedbackShort : d.errRequired;
    if (kind === "video" && !video) found.video = d.errFeedbackVideo;
    if (!consent) found.consent = d.errConsent;
    return found;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFormError("");
    const found = check();
    setErrors(found);
    const first = (Object.keys(found) as Field[])[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }

    setPhase("uploading");
    setProgress(0);
    const fail = (key: string, field?: Field) => {
      setPhase("idle");
      if (field) setErrors({ [field]: say(key) });
      else setFormError(say(key));
    };

    // A bot that filled the hidden field gets its thanks without anything being uploaded.
    const person = !website;
    let avatar: string | null = null;
    if (photo && person) {
      if (sent.current.photo?.file !== photo) {
        const r = await sendPhoto(photo, 400);
        if ("error" in r) return fail(r.error, r.error === "errFeedbackPhoto" ? "photo" : undefined);
        sent.current.photo = { file: photo, url: r.url };
      }
      avatar = sent.current.photo.url;
    }

    let media: { video: string; poster: string | null } = { video: "", poster: null };
    if (kind === "video" && video && person) {
      if (sent.current.video?.file !== video) {
        const r = await sendVideo(
          {
            endpoint: VIDEO_ENDPOINT,
            folder: VIDEO_FOLDER,
            cover: async (frame) => {
              const cover = await sendPhoto(frame, 1080);
              return "url" in cover ? cover.url : null;
            },
          },
          video,
          setProgress,
        );
        if ("problem" in r) return fail(VIDEO_ERROR[r.problem], ["type", "big", "play", "noPicture"].includes(r.problem) ? "video" : undefined);
        sent.current.video = { file: video, ...r };
      }
      media = sent.current.video;
    }

    setPhase("sending");
    const result = await submitFeedback({
      kind,
      orderNo,
      name,
      role,
      text: kind === "text" ? text : "",
      avatar,
      video: kind === "video" ? media.video : null,
      poster: kind === "video" ? media.poster : null,
      consent,
      website,
    }).catch(() => ({ ok: false as const, error: "errFeedbackSave" as const }));
    if (!result.ok) return fail(result.error);
    setPhase("done");
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  /** A fresh form: the next feedback may be someone else's, on the same phone. */
  const again = () => {
    setKind("text");
    setOrderNo("");
    setName("");
    setRole("");
    setText("");
    setPhoto(null);
    setVideo(null);
    setConsent(false);
    setErrors({});
    setFormError("");
    sent.current = {};
    setPhase("idle");
  };

  if (phase === "done") {
    return (
      <div role="status" className="flex flex-col items-center gap-4 py-6 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-brand text-fg-inverse">
          <CheckIcon className="size-7" />
        </span>
        <h2 className="text-h3">{d.fbThanks}</h2>
        <p className="max-w-sm text-body-md text-fg-secondary">{d.fbThanksBody}</p>
        <div className="mt-2 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href={pathIn(lang, "/shop")} className="btn-primary">{d.continueShopping}</Link>
          <button type="button" onClick={again} className="btn-secondary">{d.fbAnother}</button>
        </div>
      </div>
    );
  }

  const fieldError = (field: Field) =>
    errors[field] ? (
      <p id={`${id}-${field}-error`} role="alert" className="mt-1.5 text-body-sm font-medium text-fg-error">
        {errors[field]}
      </p>
    ) : null;
  const invalid = (field: Field) => ({ "aria-invalid": Boolean(errors[field]), "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined, "data-field": field });

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-5">
      <fieldset disabled={busy} className="flex flex-col gap-5">
        <div role="radiogroup" aria-label={d.fbKind} className="grid grid-cols-2 gap-1 rounded-full border border-border-strong p-1">
          {(["text", "video"] as const).map((option) => (
            <label key={option} className="relative cursor-pointer">
              <input type="radio" name={`${id}-kind`} value={option} checked={kind === option} onChange={() => setKind(option)} className="peer sr-only" />
              <span className="flex h-11 items-center justify-center gap-2 rounded-full text-label-md text-fg-secondary transition-colors peer-checked:bg-brand peer-checked:text-fg-inverse peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                {option === "text" ? <QuoteIcon className="size-4" /> : <PlayIcon className="size-4" />}
                {option === "text" ? d.fbWritten : d.fbVideo}
              </span>
            </label>
          ))}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-name`} className="label">{d.fbName}</label>
            <input id={`${id}-name`} autoComplete="name" maxLength={MAX_FEEDBACK_LINE} value={name} onChange={(e) => { setName(e.target.value); clear("name"); }} className="field" {...invalid("name")} />
            {fieldError("name")}
          </div>
          <div>
            <label htmlFor={`${id}-role`} className="label">{d.fbRole}</label>
            <input id={`${id}-role`} autoComplete="organization-title" maxLength={MAX_FEEDBACK_LINE} placeholder={d.fbRolePlaceholder} value={role} onChange={(e) => { setRole(e.target.value); clear("role"); }} className="field" {...invalid("role")} />
            {fieldError("role")}
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-order`} className="label">{d.fbOrderNo}</label>
          <input id={`${id}-order`} autoComplete="off" autoCapitalize="characters" placeholder="MT-XXXXXX-XXXX" value={orderNo} onChange={(e) => { setOrderNo(e.target.value); clear("orderNo"); }} className="field uppercase placeholder:normal-case" {...invalid("orderNo")} />
          {errors.orderNo ? fieldError("orderNo") : <p className="mt-1.5 text-body-sm text-fg-secondary">{d.fbOrderHint}</p>}
        </div>

        <div>
          <p className="label">{d.fbPhoto}</p>
          <div className="flex items-center gap-4">
            {photoUrl ? (
              <img src={photoUrl} alt="" className="size-16 shrink-0 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-brand-soft text-label text-fg-brand">{initials(name) || "?"}</span>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="button" onClick={() => photoInput.current?.click()} className={smallButton} data-field="photo">{photo ? d.fbChangePhoto : d.fbAddPhoto}</button>
              {photo && <button type="button" onClick={() => { setPhoto(null); clear("photo"); }} className="text-label-md text-fg-error underline-offset-4 hover:underline">{d.fbRemove}</button>}
            </div>
          </div>
          {errors.photo ? fieldError("photo") : <p className="mt-1.5 text-body-sm text-fg-secondary">{d.fbPhotoHint}</p>}
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              setPhoto(file);
              clear("photo");
            }
          }} />
        </div>

        {kind === "text" ? (
          <div>
            <label htmlFor={`${id}-text`} className="label">{d.fbText}</label>
            <textarea id={`${id}-text`} rows={5} maxLength={MAX_TESTIMONIAL_TEXT} value={text} onChange={(e) => { setText(e.target.value); clear("text"); }} className="field" {...invalid("text")} />
            <div className="mt-1.5 flex items-start justify-between gap-3">
              <div className="min-w-0">{fieldError("text")}</div>
              <span className="shrink-0 text-body-sm text-fg-tertiary tabular-nums">{text.length}/{MAX_TESTIMONIAL_TEXT}</span>
            </div>
          </div>
        ) : (
          <div>
            <p className="label">{d.fbVideoLabel}</p>
            <div className="flex items-center gap-4">
              <div className="relative grid aspect-[9/16] w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-neutral-900 text-fg-inverse/70">
                {videoUrl ? <video src={videoUrl} controls playsInline preload="metadata" className="absolute inset-0 size-full object-contain" /> : <PlayIcon className="size-7" />}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-2">
                <button type="button" onClick={() => videoInput.current?.click()} className={smallButton} data-field="video" {...(errors.video && { "aria-describedby": `${id}-video-error` })}>{video ? d.fbChangeVideo : d.fbAddVideo}</button>
                <p className="text-body-sm text-fg-secondary">{say("fbVideoHint")}</p>
              </div>
            </div>
            {fieldError("video")}
            <input ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) pickVideo(file);
            }} />
          </div>
        )}

        <div>
          <label className="flex cursor-pointer items-start gap-3 text-body-sm text-fg-primary">
            <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); clear("consent"); }} className="mt-0.5 size-5 shrink-0 accent-brand" {...invalid("consent")} />
            <span>{d.fbConsent}</span>
          </label>
          {fieldError("consent")}
        </div>
        <input tabIndex={-1} autoComplete="off" className="hidden" aria-hidden name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </fieldset>

      {formError && <p className="rounded-md bg-error-soft p-3 text-body-sm text-fg-error" role="alert">{formError}</p>}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {phase === "uploading" ? (kind === "video" && video ? d.fbUploading.replace("{n}", String(progress)) : d.fbSending) : phase === "sending" ? d.fbSending : d.fbSend}
      </button>
      {phase === "uploading" && kind === "video" && video && (
        <div role="progressbar" aria-label={d.fbVideoLabel} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="-mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
    </form>
  );
}
