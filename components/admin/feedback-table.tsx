"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useTransition } from "react";

import { approveEditedFeedback, approveFeedback, deleteTestimonials, moveTestimonial, rejectFeedback, type Saved, saveTestimonial, setTestimonialsShown } from "@/app/admin/actions";
import type { OrderCheck } from "@/lib/feedback";
import { dhakaTime, STATUS_LABEL } from "@/lib/orders";
import type { Testimonial } from "@/lib/types";

import { BulkBar, DataTable, Menu, type MenuItem, Modal, RowMenu, toast, type Column } from "./controls";
import { blankTestimonial, TestimonialModal } from "./testimonial-modal";
import { Avatar, Button, cn, EmptyState, Icon, StatusPill, type StatusTone } from "./ui";

export type FeedbackStatus = "waiting" | "showing" | "hidden";

/** One row: feedback waiting from the public page, or a card in the home page's carousel. */
export interface FeedbackRow {
  /** Unique across both: "waiting:…" or "card:…". */
  key: string;
  id: string;
  status: FeedbackStatus;
  /** Its place in the carousel, from 0; null while waiting. */
  place: number | null;
  kind: "text" | "video";
  name: string;
  role: string;
  avatar: string | null;
  text: string;
  video: string | null;
  poster: string | null;
  orderNo: string;
  order: OrderCheck | null;
  receivedAt: string | null;
}

export const STATUS_NAME: Record<FeedbackStatus, string> = { waiting: "Waiting", showing: "Showing", hidden: "Hidden" };
const STATUS_TONE: Record<FeedbackStatus, StatusTone> = { waiting: "pending", showing: "success", hidden: "neutral" };

const cardOf = (row: FeedbackRow): Testimonial => ({
  id: row.status === "waiting" ? "" : row.id,
  enabled: row.status !== "hidden",
  kind: row.kind,
  name: row.name,
  role: row.role,
  avatar: row.avatar,
  text: row.text,
  video: row.video,
  poster: row.poster,
  orderNo: row.orderNo,
});

/** A video's cover with a play mark, else their photo, else their initials. */
function Thumb({ row, size = "size-11" }: { row: FeedbackRow; size?: string }) {
  if (row.kind === "video") {
    return (
      <span aria-hidden className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-neutral-900 text-fg-inverse", size)}>
        {row.poster && <img src={row.poster} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className="relative grid size-6 place-items-center rounded-full bg-neutral-900/60"><Icon name="play" className="size-3" /></span>
      </span>
    );
  }
  return row.avatar ? <img src={row.avatar} alt="" className={cn("shrink-0 rounded-full object-cover", size)} /> : <Avatar name={row.name} className={size} />;
}

/** The order a customer named, against the store's orders, so the admin can see it's a real buyer. */
function OrderCell({ row, long = false }: { row: FeedbackRow; long?: boolean }) {
  if (!row.orderNo) return <span className="text-fg-tertiary">{long ? "No order number given" : "—"}</span>;
  const { order } = row;
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-label-md">{row.orderNo}</span>
      {!order ? (
        <span className="truncate text-caption text-fg-tertiary">Couldn&apos;t check</span>
      ) : !order.found ? (
        <span className="truncate text-caption text-fg-error">No such order</span>
      ) : (
        <span className="truncate text-caption text-fg-secondary" title={`${order.name} · ${order.phone}`}>
          {STATUS_LABEL[order.status]} · {order.name}{long && ` · ${order.phone}`}
        </span>
      )}
    </span>
  );
}

const received = (row: FeedbackRow) => (row.receivedAt ? dhakaTime(row.receivedAt, "date") : "—");

type Confirm = { title: string; description: string; label: string; job: () => Promise<Saved>; done: string };

/**
 * Admin › Feedback's table: what customers sent from the public page waiting for approval, and the cards in the home
 * page's carousel, with their place in it. A row opens a preview; ticked rows get the bulk bar. Every change is saved
 * on the server against the list as it is now, then the page reloads its rows.
 */
export function FeedbackTable({ rows, cards, reorder, filtered, clearHref }: { rows: FeedbackRow[]; cards: number; reorder: boolean; filtered: boolean; clearHref: string }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<FeedbackRow | null>(null);
  const [editing, setEditing] = useState<FeedbackRow | null>(null);
  const [confirming, setConfirming] = useState<Confirm | null>(null);
  const [busy, start] = useTransition();

  const run = (job: () => Promise<Saved>, done?: string) =>
    start(async () => {
      const r = await job().catch(() => ({ ok: false as const, error: "Couldn't save. Check the connection and try again." }));
      if (r.ok) {
        setPicked(new Set());
        setPreview(null);
        setConfirming(null);
        if (done) toast.success(done);
      } else toast.error(r.error);
      router.refresh();
    });

  const show = (row: FeedbackRow, on: boolean) => run(() => setTestimonialsShown([row.id], on), `${row.name}'s feedback is ${on ? "showing" : "hidden"}`);
  const move = (row: FeedbackRow, to: number) => run(() => moveTestimonial(row.id, to), `${row.name}'s feedback is now #${to + 1}`);
  const approve = (row: FeedbackRow) => run(() => approveFeedback([row.id]), `${row.name}'s feedback is on the home page`);
  const reject = (row: FeedbackRow) =>
    setConfirming({ title: `Reject ${row.name}'s feedback?`, description: "It's deleted, with their photo and video. This can't be undone.", label: "Reject", job: () => rejectFeedback([row.id]), done: "Rejected and deleted" });
  const remove = (row: FeedbackRow) =>
    setConfirming({ title: `Delete ${row.name}'s feedback?`, description: "It leaves the home page, and its photo and video are deleted. This can't be undone.", label: "Delete", job: () => deleteTestimonials([row.id]), done: "Deleted" });

  const menu = (row: FeedbackRow): MenuItem[] => {
    const open = { label: "Preview", onSelect: () => setPreview(row) };
    if (row.status === "waiting") {
      return [open, { label: "Edit, then approve", onSelect: () => setEditing(row) }, { separator: true }, { label: "Reject", destructive: true, onSelect: () => reject(row) }];
    }
    const place = row.place ?? 0;
    return [
      open,
      { label: row.status === "showing" ? "Hide" : "Show", onSelect: () => show(row, row.status !== "showing") },
      { separator: true },
      { label: "Move to the top", disabled: place === 0, onSelect: () => move(row, 0) },
      ...(reorder ? [{ label: "Move up", disabled: place === 0, onSelect: () => move(row, place - 1) }, { label: "Move down", disabled: place >= cards - 1, onSelect: () => move(row, place + 1) }] : []),
      { label: "Move to the bottom", disabled: place >= cards - 1, onSelect: () => move(row, cards - 1) },
      { separator: true },
      { label: "Delete", destructive: true, onSelect: () => remove(row) },
    ];
  };

  const columns: Column<FeedbackRow>[] = [
    {
      key: "feedback",
      header: "Feedback",
      cell: (row) => (
        <span className="flex items-center gap-3">
          <Thumb row={row} />
          <span className="min-w-0">
            <span className="block truncate text-label-md">
              {row.name}
              <span className="font-normal text-fg-secondary"> · {row.role}</span>
            </span>
            <span className="block truncate text-caption text-fg-secondary">{row.kind === "video" ? "Video" : `“${row.text}”`}</span>
          </span>
        </span>
      ),
    },
    { key: "order", header: "Order", width: "w-44", cell: (row) => <OrderCell row={row} /> },
    { key: "received", header: "Received", width: "w-28", cell: (row) => <span className="text-fg-secondary">{received(row)}</span> },
    {
      key: "status",
      header: "Status",
      width: "w-32",
      cell: (row) =>
        row.status === "waiting" ? (
          <StatusPill tone="pending">Waiting</StatusPill>
        ) : (
          <Menu
            align="start"
            items={[{ label: row.status === "showing" ? "Hide it" : "Show it", disabled: busy, onSelect: () => show(row, row.status !== "showing") }]}
            trigger={
              <button type="button" aria-label={`${row.name}'s feedback is ${STATUS_NAME[row.status].toLowerCase()}. Change status`} className="rounded-full transition-shadow hover:shadow-[0_0_0_2px_var(--color-border-strong)] focus-visible:outline-2 focus-visible:outline-brand">
                <StatusPill tone={STATUS_TONE[row.status]} className="px-3.5 py-1.5 pr-2.5 text-label-md">{STATUS_NAME[row.status]}<Icon name="chevronDown" className="size-4" /></StatusPill>
              </button>
            }
          />
        ),
    },
    {
      key: "place",
      header: "Place",
      width: "w-24",
      cell: (row) =>
        row.place === null ? (
          <span className="text-fg-tertiary">—</span>
        ) : (
          <label className="relative inline-flex">
            <select
              aria-label={`Place of ${row.name}'s feedback in the carousel`}
              value={row.place}
              disabled={busy}
              onChange={(e) => move(row, Number(e.target.value))}
              className="appearance-none rounded-md border border-border bg-surface py-1.5 pr-7 pl-3 text-label-md text-fg-primary tabular-nums focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand-soft focus-visible:outline-none"
            >
              {Array.from({ length: cards }, (_, i) => <option key={i} value={i}>#{i + 1}</option>)}
            </select>
            <Icon name="chevronDown" className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-fg-tertiary" />
          </label>
        ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      width: "w-40",
      className: "text-right",
      cell: (row) => (
        <span className="flex items-center justify-end gap-1">
          {row.status === "waiting" ? (
            <Button size="sm" disabled={busy} onClick={() => approve(row)}>Approve</Button>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(row)}>Edit</Button>
          )}
          <RowMenu label={`More for ${row.name}'s feedback`} items={menu(row)} />
        </span>
      ),
    },
  ];

  const empty = (
    <EmptyState title={filtered ? "No feedback matches" : "No feedback yet"}>
      {filtered ? <Link href={clearHref} className="text-fg-brand underline-offset-4 hover:underline">Clear filters</Link> : "Send customers the feedback link, or add feedback you already have."}
    </EmptyState>
  );

  const pickedRows = rows.filter((r) => picked.has(r.key));
  const waitingIds = pickedRows.filter((r) => r.status === "waiting").map((r) => r.id);
  const cardIds = pickedRows.filter((r) => r.status !== "waiting").map((r) => r.id);
  const count = (n: number, total: number) => (n === total ? "" : ` ${n}`);
  const bulk = [
    ...(waitingIds.length
      ? [
          { label: `Approve${count(waitingIds.length, picked.size)}`, onSelect: () => run(() => approveFeedback(waitingIds), `${waitingIds.length} approved onto the home page`) },
          { label: `Reject${count(waitingIds.length, picked.size)}`, onSelect: () => setConfirming({ title: `Reject ${waitingIds.length} feedback?`, description: "They're deleted, with their photos and videos. This can't be undone.", label: "Reject", job: () => rejectFeedback(waitingIds), done: `${waitingIds.length} rejected` }) },
        ]
      : []),
    ...(cardIds.length
      ? [
          { label: `Show${count(cardIds.length, picked.size)}`, onSelect: () => run(() => setTestimonialsShown(cardIds, true), `${cardIds.length} showing`) },
          { label: `Hide${count(cardIds.length, picked.size)}`, onSelect: () => run(() => setTestimonialsShown(cardIds, false), `${cardIds.length} hidden`) },
          { label: `Delete${count(cardIds.length, picked.size)}`, onSelect: () => setConfirming({ title: `Delete ${cardIds.length} feedback?`, description: "They leave the home page, and their photos and videos are deleted. This can't be undone.", label: "Delete", job: () => deleteTestimonials(cardIds), done: `${cardIds.length} deleted` }) },
        ]
      : []),
  ];

  return (
    <>
      <div className="max-lg:hidden">
        <DataTable
          label="Feedback"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.key}
          minWidth="min-w-220"
          busy={busy}
          onRowClick={setPreview}
          rowClassName={(row) => (row.status === "hidden" ? "text-fg-tertiary" : undefined)}
          empty={empty}
          selection={{
            selected: picked,
            onChange: (key, on) => setPicked((s) => { const n = new Set(s); if (on) n.add(key); else n.delete(key); return n; }),
            onChangeAll: (on) => setPicked(on ? new Set(rows.map((r) => r.key)) : new Set()),
            allLabel: "Select all feedback on this page",
            rowLabel: (key) => `Select ${rows.find((r) => r.key === key)?.name ?? "feedback"}`,
          }}
        />
      </div>

      <ul className="flex flex-col gap-3 lg:hidden">
        {rows.length === 0 && <li className="rounded-lg border border-border bg-surface px-6 py-10">{empty}</li>}
        {rows.map((row) => (
          <li key={row.key}>
            <button type="button" onClick={() => setPreview(row)} className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-3 text-left focus-visible:outline-2 focus-visible:outline-brand">
              <Thumb row={row} size="size-14" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label-md">{row.name}</span>
                <span className="block truncate text-caption text-fg-secondary">{row.role}</span>
                <span className="block truncate text-caption text-fg-secondary">{row.kind === "video" ? "Video" : `“${row.text}”`}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <StatusPill tone={STATUS_TONE[row.status]}>{STATUS_NAME[row.status]}</StatusPill>
                {row.place !== null && <span className="text-caption text-fg-tertiary">#{row.place + 1}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <BulkBar count={picked.size} busy={busy} onClear={() => setPicked(new Set())} actions={bulk} />

      {preview && (
        <Modal
          open
          onOpenChange={(o) => !o && setPreview(null)}
          title={preview.name}
          description={preview.role}
          footer={
            preview.status === "waiting" ? (
              <>
                <Button variant="outline" disabled={busy} className="text-fg-error!" onClick={() => reject(preview)}>Reject</Button>
                <Button variant="outline" disabled={busy} onClick={() => { setEditing(preview); setPreview(null); }}>Edit</Button>
                <Button loading={busy} onClick={() => approve(preview)}>Approve</Button>
              </>
            ) : (
              <>
                <Button variant="outline" disabled={busy} className="text-fg-error!" onClick={() => remove(preview)}>Delete</Button>
                <Button variant="outline" disabled={busy} onClick={() => { setEditing(preview); setPreview(null); }}>Edit</Button>
                <Button loading={busy} onClick={() => show(preview, preview.status !== "showing")}>{preview.status === "showing" ? "Hide" : "Show"}</Button>
              </>
            )
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {preview.avatar ? <img src={preview.avatar} alt="" className="size-12 rounded-full object-cover" /> : <Avatar name={preview.name} className="size-12" />}
              <StatusPill tone={STATUS_TONE[preview.status]}>{STATUS_NAME[preview.status]}</StatusPill>
              {preview.place !== null && <span className="text-body-sm text-fg-secondary">#{preview.place + 1} of {cards} in the carousel</span>}
              <span className="text-body-sm text-fg-tertiary">Received {received(preview)}</span>
            </div>
            {preview.kind === "video" && preview.video ? (
              <video src={preview.video} poster={preview.poster ?? undefined} controls playsInline preload="metadata" className="mx-auto aspect-[9/16] max-h-[55vh] rounded-lg bg-neutral-900 object-contain" />
            ) : (
              <blockquote className="rounded-lg bg-muted p-4 text-body-md whitespace-pre-line text-fg-primary">“{preview.text}”</blockquote>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-caption text-fg-tertiary uppercase">Order</span>
              <OrderCell row={preview} long />
            </div>
          </div>
        </Modal>
      )}

      {editing && (
        <TestimonialModal
          key={editing.key}
          item={cardOf(editing)}
          title={editing.status === "waiting" ? `${editing.name}'s feedback` : `Edit ${editing.name}'s feedback`}
          description={editing.status === "waiting" ? "Fix what you need, then approve it onto the home page." : "Saved as soon as you press Save."}
          applyLabel={editing.status === "waiting" ? "Approve" : "Save"}
          onCancel={() => setEditing(null)}
          onApply={async (item) => {
            const waiting = editing.status === "waiting";
            const r: Saved = await (waiting ? approveEditedFeedback(editing.id, item) : saveTestimonial(item)).catch(() => ({ ok: false as const, error: "Couldn't save. Check the connection and try again." }));
            if (!r.ok) {
              toast.error(r.error);
              return false;
            }
            toast.success(waiting ? `${item.name}'s feedback is on the home page` : "Saved");
            setEditing(null);
            router.refresh();
            return true;
          }}
        />
      )}

      <Modal
        open={Boolean(confirming)}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={confirming?.title ?? ""}
        description={confirming?.description}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirming(null)}>Keep it</Button>
            <Button loading={busy} onClick={() => confirming && run(confirming.job, confirming.done)}>{confirming?.label}</Button>
          </>
        }
      />
    </>
  );
}

/** The page's own buttons: copy the public link, and add feedback the admin already has. */
export function FeedbackHeaderActions({ link, full }: { link: string; full: boolean }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() =>
          navigator.clipboard
            ?.writeText(link)
            .then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            })
            .catch(() => toast.error("Couldn't copy. Open the link and copy it from the address bar."))
        }
      >
        <Icon name={copied ? "check" : "copy"} />
        {copied ? "Copied" : "Copy feedback link"}
      </Button>
      <Button disabled={full} onClick={() => setAdding(true)}>+ Add feedback</Button>
      {adding && (
        <TestimonialModal
          item={blankTestimonial()}
          title="Add customer feedback"
          description="Feedback a customer gave you elsewhere, with their permission. It goes first in the carousel, showing."
          applyLabel="Add feedback"
          onCancel={() => setAdding(false)}
          onApply={async (item) => {
            const r: Saved = await saveTestimonial(item).catch(() => ({ ok: false as const, error: "Couldn't save. Check the connection and try again." }));
            if (!r.ok) {
              toast.error(r.error);
              return false;
            }
            toast.success("Added to the home page");
            setAdding(false);
            router.refresh();
            return true;
          }}
        />
      )}
    </>
  );
}
