"use client";

import { useState, useTransition } from "react";

import { findTelegramChats, saveTelegramSettings, sendTestTelegram } from "@/app/admin/actions";
import { ALERT_LABELS } from "@/lib/alerts";
import { dhakaTime } from "@/lib/orders";
import type { TelegramChat, TelegramView } from "@/lib/telegram";

import { SwitchRow, toast } from "./controls";
import { Input } from "./fields";
import { Button, Callout, cn, ContentCard, FormField, StatusPill } from "./ui";

const KIND: Record<TelegramChat["kind"], string> = { person: "Private chat", group: "Group", channel: "Channel" };
const link = "text-fg-brand underline underline-offset-4";

/**
 * Telegram alerts, saved on their own (not with the rest of Settings), because the token is a secret: it goes to the
 * server once and only its last characters ever come back. The chat is picked from the ones the bot has heard from,
 * so nobody has to dig out a group's ID.
 */
export function TelegramAlerts({ initial, onSaved }: { initial: TelegramView; onSaved: (view: TelegramView) => void }) {
  const [view, setViewHere] = useState(initial);
  const setView = (next: TelegramView) => {
    setViewHere(next);
    onSaved(next);
  };
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState(initial.chatId);
  const [events, setEvents] = useState(initial.events);
  const [found, setFound] = useState<{ bot: string; chats: TelegramChat[] } | null>(null);
  const [saving, startSave] = useTransition();
  const [testing, startTest] = useTransition();
  const [finding, startFind] = useTransition();

  const dirty = token.trim() !== "" || chatId !== view.chatId || JSON.stringify(events) !== JSON.stringify(view.events);
  const reset = (next: TelegramView) => {
    setView(next);
    setToken("");
    setChatId(next.chatId);
    setEvents(next.events);
    setFound(null);
  };

  const find = () =>
    startFind(async () => {
      const r = await findTelegramChats(token);
      if (!r.ok) return toast.error(r.error);
      setFound({ bot: r.bot, chats: r.chats });
      // The usual case, one team group: pick it.
      if (r.chats.length === 1) setChatId(r.chats[0]!.id);
    });

  const save = (remove = false) =>
    startSave(async () => {
      const r = await saveTelegramSettings({ token, remove, chatId, events });
      if (!r.ok) return toast.error(r.error);
      reset(r.view);
      toast.success(remove ? "Telegram alerts are off." : "Saved");
    });

  const test = () =>
    startTest(async () => {
      const r = await sendTestTelegram();
      if (r.ok) {
        setView(r.view);
        toast.success(`Sent to ${r.view.chatTitle || "the chat"}. Check Telegram.`);
      } else toast.error(r.error);
    });

  const status = view.unreadable
    ? <StatusPill tone="failed">Enter the token again</StatusPill>
    : !view.hasToken
      ? <StatusPill tone="neutral">Off</StatusPill>
      : view.status.lastError && (!view.status.lastSent || view.status.lastError.at > view.status.lastSent.at)
        ? <StatusPill tone="failed">Last message failed</StatusPill>
        : <StatusPill tone="success">On</StatusPill>;

  const bot = found?.bot || view.bot;
  const botLink = bot ? <a href={`https://t.me/${bot}`} target="_blank" rel="noopener" className={link}>@{bot}</a> : "the bot";

  return (
    <div className="flex flex-col gap-4">
      <ContentCard padding="md" title="Telegram alerts" subtitle="New orders and other news, sent to your team's Telegram group the moment they happen. Free." action={status}>
        {view.unreadable && <Callout tone="error">The saved token can't be read, because ADMIN_SECRET has changed since it was saved. Paste the token again, pick the chat and save.</Callout>}
        {!view.hasToken && (
          <div className="rounded-md bg-muted px-4 py-3 text-body-sm text-fg-secondary">
            <p className="text-label-md text-fg-primary">Setting it up takes a few minutes</p>
            <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5">
              <li>In Telegram, open <a href="https://t.me/BotFather" target="_blank" rel="noopener" className={link}>@BotFather</a>, send <code>/newbot</code>, and name the bot, e.g. “Matir Taan Orders”. It replies with a token.</li>
              <li>Add the bot to your team&apos;s Telegram group. Just for you? Open the bot and press Start instead.</li>
              <li>Paste the token below, press <strong>Find chats</strong>, pick the group, and save.</li>
            </ol>
          </div>
        )}
        <Input
          label="Bot token"
          type="password"
          value={token}
          onChange={setToken}
          placeholder={view.hasToken ? `Saved (${view.tokenHint}). Paste a new one to replace it.` : "123456789:AAH…"}
          hint={view.bot ? <>The bot: <a href={`https://t.me/${view.bot}`} target="_blank" rel="noopener" className={link}>@{view.bot}</a>. Its token is in @BotFather › /mybots › API Token.</> : "From @BotFather, after /newbot."}
        />

        <FormField label="Chat" hint={found ? undefined : "Lists the groups and people the bot has heard from in the last day."}>
          <Button variant="outline" size="sm" loading={finding} disabled={!token.trim() && !view.hasToken} onClick={find} className="justify-self-start">Find chats</Button>
          {found && (found.chats.length ? (
            <div role="radiogroup" aria-label="Send alerts to" className="flex flex-col gap-2">
              {found.chats.map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  role="radio"
                  aria-checked={chatId === chat.id}
                  onClick={() => setChatId(chat.id)}
                  className={cn("flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand", chatId === chat.id ? "border-border-brand bg-brand-soft" : "border-border-strong hover:bg-muted")}
                >
                  <span className="min-w-0 truncate text-label-md text-fg-primary">{chat.title}</span>
                  <span className="shrink-0 text-caption text-fg-tertiary">{KIND[chat.kind]}</span>
                </button>
              ))}
            </div>
          ) : (
            <Callout>No chats yet. Add {botLink} to your group (or open it and press Start), then press Find chats again. Added it more than a day ago? Send <code>/start@{bot || "yourbot"}</code> in the group first.</Callout>
          ))}
        </FormField>
        <Input
          label="Chat ID"
          value={chatId}
          onChange={setChatId}
          placeholder="-1001234567890"
          hint={chatId && chatId === view.chatId && view.chatTitle ? `Sending to ${view.chatTitle}.` : "Filled in when you pick a chat above. A group's ID starts with -."}
        />
      </ContentCard>

      <ContentCard padding="md" title="What to send to Telegram">
        {ALERT_LABELS.map((e) => (
          <SwitchRow key={e.id} label={e.label} description={e.description} checked={events[e.id]} onCheckedChange={(on) => setEvents((cur) => ({ ...cur, [e.id]: on }))} />
        ))}
      </ContentCard>

      <ContentCard padding="md" title="Check it works">
        <dl className="flex flex-col gap-2 text-body-sm">
          <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-secondary">Last sent</dt><dd className="text-fg-primary">{view.status.lastSent ? `${dhakaTime(view.status.lastSent.at)} · ${view.status.lastSent.subject}` : "Nothing yet"}</dd></div>
          {view.status.lastError && <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-secondary">Last failure</dt><dd className="text-fg-error">{dhakaTime(view.status.lastError.at)} · {view.status.lastError.message}</dd></div>}
        </dl>
        <Button variant="outline" loading={testing} disabled={dirty || !view.hasToken || !view.chatId || view.unreadable} onClick={test} className="self-start">Send a test message</Button>
        {dirty && view.hasToken && <p className="text-caption text-fg-tertiary">Save your changes first; the test uses what&apos;s saved.</p>}
      </ContentCard>

      <div className="flex flex-wrap justify-end gap-3">
        {view.hasToken && <Button variant="outline" disabled={saving} onClick={() => confirm("Turn off Telegram alerts? The bot stays in your group but stops posting, until you add the token again.") && save(true)}>Turn off</Button>}
        <Button variant="outline" disabled={!dirty || saving} onClick={() => reset(view)}>Discard</Button>
        <Button loading={saving} disabled={!dirty} onClick={() => save()}>Save Telegram alerts</Button>
      </div>
    </div>
  );
}
