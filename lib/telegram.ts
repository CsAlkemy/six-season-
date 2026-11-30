import { type AlertEvents, type AlertStatus, withDefaults } from "./alerts";
import type { SendResult } from "./email";
import { maskSecret, openVault, readVault, writeVault } from "./vault";

/**
 * Alerts to the team on Telegram, sent by the store's own bot (made in a minute with @BotFather, and free). The bot
 * posts to one chat: a team group, a channel, or one person's chat with the bot. Set up in Admin › Settings ›
 * Notifications; the token is kept in the vault, never in settings.json, and never written to a log.
 */

export interface TelegramConfig {
  /** From @BotFather, `123456789:AA…`. */
  token: string;
  /** The bot's username, from Telegram when the token was saved. */
  bot: string;
  /** A group or channel (negative) or a person (positive). */
  chatId: string;
  /** The chat's name when it was saved, for the settings page. */
  chatTitle: string;
  events: AlertEvents;
}

/** What the settings page gets: everything but the token itself. */
export interface TelegramView {
  hasToken: boolean;
  tokenHint: string;
  bot: string;
  chatId: string;
  chatTitle: string;
  events: AlertEvents;
  /** Saved, but ADMIN_SECRET has changed since, so it can't be read. */
  unreadable: boolean;
  status: AlertStatus;
}

export interface TelegramChat {
  id: string;
  title: string;
  kind: "person" | "group" | "channel";
}

/** One alert, in Telegram's HTML (b, i, code and a), with a button under it that opens a page. */
export interface TelegramMessage {
  /** One plain line, for the settings page's "last sent". */
  subject: string;
  html: string;
  button?: { label: string; url: string };
}

const CONFIG = "telegram";
const STATUS = "telegram-status";

export const TOKEN = /^\d{5,15}:[\w-]{30,60}$/;
/** A chat's number, or a public channel's @name. */
export const CHAT_ID = /^(-?\d{5,20}|@[A-Za-z]\w{3,31})$/;
/** Telegram's limit for one message, counted after the HTML is read; the HTML itself is always longer. */
const MAX_MESSAGE = 4096;

export const loadTelegramConfig = async (): Promise<TelegramConfig | null> => {
  const saved = await readVault<TelegramConfig>(CONFIG);
  return saved && { ...saved, events: withDefaults(saved.events) };
};

export const saveTelegramConfig = (config: TelegramConfig) => writeVault(CONFIG, config);

export async function telegramView(): Promise<TelegramView> {
  const [{ value, unreadable }, status] = await Promise.all([openVault<TelegramConfig>(CONFIG), readVault<AlertStatus>(STATUS)]);
  return {
    hasToken: Boolean(value?.token),
    tokenHint: maskSecret(value?.token ?? ""),
    bot: value?.bot ?? "",
    chatId: value?.chatId ?? "",
    chatTitle: value?.chatTitle ?? "",
    events: withDefaults(value?.events),
    unreadable,
    status: status ?? {},
  };
}

async function record(patch: AlertStatus) {
  try {
    await writeVault(STATUS, { ...(await readVault<AlertStatus>(STATUS)), ...patch });
  } catch (error) {
    console.error("telegram: status", error);
  }
}

/* Talking to Telegram */

interface Chat {
  id: number;
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface Update {
  message?: { chat: Chat; migrate_to_chat_id?: number };
  edited_message?: { chat: Chat };
  channel_post?: { chat: Chat };
  my_chat_member?: { chat: Chat; new_chat_member: { status: string } };
}

type Called<T> = { ok: true; result: T } | { ok: false; error: string; description: string; movedTo?: string };

/** One Bot API call. Never throws, and nothing it returns or logs holds the token. */
async function call<T>(token: string, method: string, body: object = {}): Promise<Called<T>> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const reply = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; error_code?: number; description?: string; parameters?: { migrate_to_chat_id?: number; retry_after?: number } } | null;
    if (reply?.ok) return { ok: true, result: reply.result as T };
    const description = reply?.description ?? "";
    const movedTo = reply?.parameters?.migrate_to_chat_id;
    return { ok: false, error: telegramError(reply?.error_code ?? res.status, description, reply?.parameters?.retry_after), description, ...(movedTo && { movedTo: String(movedTo) }) };
  } catch (caught) {
    return { ok: false, error: caught instanceof Error && caught.name === "TimeoutError" ? "Telegram didn't answer in time." : "Couldn't reach Telegram.", description: "" };
  }
}

/** Telegram's errors, with what to do about the common ones. */
function telegramError(status: number, description: string, retryAfter?: number): string {
  const said = description.toLowerCase();
  if (status === 401 || status === 404) return "Telegram didn't accept the bot token. Copy it again from @BotFather (/mybots › your bot › API Token).";
  if (said.includes("chat not found")) return "The bot can't find that chat. Add the bot to the group (or open the bot and press Start), then find the chat again.";
  if (said.includes("bot was kicked")) return "The bot was removed from the chat. Add it back, then send a test.";
  if (said.includes("bot was blocked")) return "The bot is blocked in that chat. Open the bot in Telegram and press Restart.";
  if (said.includes("can't initiate conversation")) return "Open the bot in Telegram and press Start first: a bot can't write to someone who hasn't.";
  if (said.includes("not a member of the channel") || said.includes("administrator rights")) return "In a channel, the bot must be an admin that can post messages.";
  if (said.includes("not a member")) return "The bot isn't in that chat. Add it to the group, then try again.";
  if (said.includes("not enough rights")) return "The group doesn't let the bot send messages. Allow it in the group's permissions, or make the bot an admin.";
  if (said.includes("webhook is active")) return "This bot is linked to another service (it has a webhook), so its chats can't be listed here. Type the chat ID instead, or make a new bot just for the store.";
  if (said.includes("terminated by other getupdates")) return "Another program is reading this bot's messages right now. Try again in a minute, or make a new bot just for the store.";
  if (status === 429) return `Telegram is limiting messages for a moment${retryAfter ? ` (try again in ${retryAfter} seconds)` : ""}.`;
  return description ? `Telegram: ${description}` : `Telegram answered with error ${status}.`;
}

const chatOf = (chat: Chat): TelegramChat => ({
  id: String(chat.id),
  title: chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(" ") || (chat.username ? `@${chat.username}` : String(chat.id)),
  kind: chat.type === "private" ? "person" : chat.type === "channel" ? "channel" : "group",
});

/** The bot behind a token: its username, or why Telegram wouldn't say. */
export async function botOf(token: string): Promise<{ ok: true; bot: string } | { ok: false; error: string }> {
  const me = await call<{ username?: string; first_name: string }>(token, "getMe");
  return me.ok ? { ok: true, bot: me.result.username ?? me.result.first_name } : me;
}

/** A chat the bot can see, by its ID or @name, with its name and lasting ID. */
export async function chatInfo(token: string, chatId: string): Promise<{ ok: true; chat: TelegramChat } | { ok: false; error: string }> {
  const found = await call<Chat>(token, "getChat", { chat_id: chatId });
  return found.ok ? { ok: true, chat: chatOf(found.result) } : found;
}

/**
 * The chats the bot has been added to or written in over the last day (as long as Telegram keeps them), newest
 * last. Nothing else reads this bot's updates, so taking the latest ones loses nothing.
 */
export async function recentChats(token: string): Promise<{ ok: true; bot: string; chats: TelegramChat[] } | { ok: false; error: string }> {
  const me = await botOf(token);
  if (!me.ok) return me;
  const updates = await call<Update[]>(token, "getUpdates", { offset: -100, limit: 100, timeout: 0 });
  if (!updates.ok) return updates;
  const chats = new Map<string, TelegramChat>();
  for (const update of updates.result) {
    const member = update.my_chat_member;
    const chat = member?.chat ?? update.message?.chat ?? update.edited_message?.chat ?? update.channel_post?.chat;
    if (!chat) continue;
    const id = String(chat.id);
    chats.delete(id);
    // Removed from the chat since, or the group moved to a new ID: the bot can't post there any more.
    if ((member && ["left", "kicked"].includes(member.new_chat_member.status)) || update.message?.migrate_to_chat_id) continue;
    chats.set(id, chatOf(chat));
  }
  return { ok: true, bot: me.bot, chats: [...chats.values()] };
}

/** Telegram's HTML as plain text, for a message too long, or one Telegram can't read. */
const plain = (html: string) =>
  html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Sends one alert to the saved chat. Never throws; a failure is returned and remembered for the settings page. */
export async function sendTelegram(config: TelegramConfig, message: TelegramMessage): Promise<SendResult> {
  if (!config.token || !config.chatId) return { ok: false, error: "Telegram alerts aren't set up." };
  const fits = message.html.length <= MAX_MESSAGE;
  const body = (chatId: string, asHtml: boolean) => ({
    chat_id: chatId,
    ...(asHtml ? { text: message.html, parse_mode: "HTML" } : { text: plain(message.html).slice(0, MAX_MESSAGE) }),
    link_preview_options: { is_disabled: true },
    // Telegram only takes https:// links in buttons.
    ...(message.button?.url.startsWith("https://") && { reply_markup: { inline_keyboard: [[{ text: message.button.label, url: message.button.url }]] } }),
  });

  let chatId = config.chatId;
  let sent = await call(config.token, "sendMessage", body(chatId, fits));
  // A group that became a supergroup (Telegram does this as a group grows or gets admins) has a new ID: follow it.
  if (!sent.ok && sent.movedTo) {
    chatId = sent.movedTo;
    sent = await call(config.token, "sendMessage", body(chatId, fits));
  }
  // An alert matters more than its bold text: if Telegram can't read the HTML, send it plain.
  if (!sent.ok && fits && /can't parse entities/i.test(sent.description)) sent = await call(config.token, "sendMessage", body(chatId, false));

  if (sent.ok) {
    if (chatId !== config.chatId) await saveTelegramConfig({ ...config, chatId }).catch((error) => console.error("telegram: new chat ID", error));
    await record({ lastSent: { at: new Date().toISOString(), subject: message.subject } });
    return { ok: true };
  }
  console.error("sendTelegram", sent.error);
  await record({ lastError: { at: new Date().toISOString(), subject: message.subject, message: sent.error } });
  return { ok: false, error: sent.error };
}
