import { after } from "next/server";

import type { AlertEvents } from "./alerts";
import { COURIER_NAME, STAGE_LABEL } from "./couriers/meta";
import { districtName } from "./districts";
import { type Email, esc, layout, loadEmailConfig, rows, section, sendEmail } from "./email";
import { taka } from "./i18n";
import { paymentIsCash, paymentName } from "./payments";
import { absolute } from "./site";
import type { StockAlert } from "./stock";
import { loadTelegramConfig, sendTelegram, type TelegramMessage } from "./telegram";
import type { FeedbackSubmission, Order, Review, ShipmentStage } from "./types";

/**
 * Alerts for the team, by email and on Telegram: each is built and sent after the response has gone out, so neither a
 * slow service nor a missing setup ever holds up or fails a checkout. Which ones go out, and where, is set in
 * Admin › Settings › Notifications; each channel has its own switches, so an alert can be built for one and not the other.
 */
interface Alert {
  email: (events: AlertEvents) => Email | null;
  telegram: (events: AlertEvents) => TelegramMessage | null;
}

function later(name: string, alert: Alert) {
  const byEmail = async () => {
    const config = await loadEmailConfig();
    if (!config?.apiKey || !config.to.length) return;
    const email = alert.email(config.events);
    if (email) await sendEmail(config, email);
  };
  const onTelegram = async () => {
    const config = await loadTelegramConfig();
    if (!config?.token || !config.chatId) return;
    const message = alert.telegram(config.events);
    if (message) await sendTelegram(config, message);
  };
  // Each on its own, so one channel failing never stops the other.
  const run = () =>
    Promise.all([
      byEmail().catch((error) => console.error(`notify: ${name} by email`, error)),
      onTelegram().catch((error) => console.error(`notify: ${name} on Telegram`, error)),
    ]);
  try {
    after(run);
  } catch {
    // Outside a request (a script): just send it.
    void run();
  }
}

const adminOrder = (order: Order) => absolute(`/admin/orders/${order.id}`);
const money = (amount: number) => taka(amount, "en");

/* Telegram's HTML takes only a few tags (b, i, code, a) and wants &, < and > escaped. */
const b = (text: string) => `<b>${esc(text)}</b>`;
/** Monospace: a tap copies it in Telegram, for a phone number or a transaction ID. */
const code = (text: string) => `<code>${esc(text)}</code>`;
const line = (label: string, html: string) => `${b(`${label}:`)} ${html}`;
/** Free text cut short, so a long note can't push an alert past Telegram's limit. */
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
/** Lines that are there, with "" kept as a blank line between parts. */
const lines = (parts: (string | false | null | undefined)[]) => parts.filter((part): part is string => typeof part === "string").join("\n");
/** The most items a Telegram alert lists; an order with more says how many it left out. */
const MAX_ITEMS = 25;

function stockHtml(alerts: StockAlert[]) {
  return rows(alerts.map((a) => [`${a.product} · ${a.size}`, { html: a.left === 0 ? `<strong style="color:#b42318">Sold out</strong>` : `<strong>${a.left} left</strong>` }]));
}
const stockText = (alerts: StockAlert[]) => alerts.map((a) => `- ${a.product} · ${a.size}: ${a.left === 0 ? "sold out" : `${a.left} left`}`).join("\n");
const stockLines = (alerts: StockAlert[]) => alerts.map((a) => `• ${esc(`${a.product} · ${a.size}`)}: ${b(a.left === 0 ? "sold out" : `${a.left} left`)}`).join("\n");
function stockSubject(alerts: StockAlert[]) {
  const first = alerts[0]!;
  return alerts.length === 1 ? `${first.left === 0 ? "Sold out" : "Running low"}: ${first.product} ${first.size}${first.left ? ` (${first.left} left)` : ""}` : `${alerts.length} sizes running low`;
}

/** A new order from the store or the team, with any sizes it ran low; or just the stock part if order alerts are off. */
export function notifyNewOrder(order: Order, alerts: StockAlert[]) {
  const cash = paymentIsCash(order.payment);
  const pay = paymentName(order.payment, "en");
  const team = order.source === "admin";
  const items = order.items.map((item) => [`${item.name} · ${item.unit} × ${item.qty}`, money(item.price * item.qty)] as [string, string]);
  const totals: [string, string][] = [
    ["Subtotal", money(order.subtotal)],
    ...(order.discount ? [["Discount", `−${money(order.discount)}`] as [string, string]] : []),
    [`Delivery · ${order.zone.name}`, order.deliveryFee ? money(order.deliveryFee) : "Free"],
    ["Total", money(order.total)],
  ];
  const title = `${team ? "Order created by the team" : "New order"} #${order.no}`;
  const subject = `${team ? "Phone order" : "New order"} #${order.no} · ${money(order.total)} · ${pay}${!cash && order.payment.trxId ? " · check TrxID" : ""}`;
  const stockToo = (events: AlertEvents) => events.stock && alerts.length > 0;
  const district = districtName(order.district, "en");

  later("order", {
    email: (events) => {
      const withStock = stockToo(events);
      if (!events.orders) return withStock ? stockEmail(alerts, order) : null;
      const html = layout({
        title,
        intro: `${money(order.total)} · ${pay} · ${order.zone.name}${order.status === "new" ? " · waiting for you to confirm it" : ""}`,
        body: [
          rows([
            ["Customer", order.customer.name],
            ["Phone", { html: `<a href="tel:${esc(order.customer.phone)}" style="color:#2b2118">${esc(order.customer.phone)}</a>` }],
            ["Address", order.customer.address],
            ["District", district],
            ["Note", order.customer.note],
            ["Payment", cash ? `${pay}: collect ${money(order.total)}` : `${pay}${order.payment.trxId ? ` · TrxID ${order.payment.trxId}` : " · no transaction ID yet"}`],
          ]),
          !cash ? `<p style="margin:10px 0 0;color:#b54708;font-size:13px">Check the money has arrived before you confirm it.</p>` : "",
          section("Items", rows([...items, ...totals])),
          withStock ? section("Stock running low", stockHtml(alerts)) : "",
          order.adminNote ? section("Internal note", `<p style="margin:0">${esc(order.adminNote)}</p>`) : "",
        ].join(""),
        button: { label: "Open the order", href: adminOrder(order) },
      });
      const text = [
        title,
        `${money(order.total)} · ${pay}${order.payment.trxId ? ` · TrxID ${order.payment.trxId}` : ""}`,
        "",
        `${order.customer.name} · ${order.customer.phone}`,
        order.customer.address,
        [district, order.zone.name].filter(Boolean).join(" · "),
        order.customer.note && `Note: ${order.customer.note}`,
        "",
        ...items.map(([label, value]) => `${label}: ${value}`),
        ...totals.map(([label, value]) => `${label}: ${value}`),
        withStock ? `\nStock running low:\n${stockText(alerts)}` : "",
        "",
        adminOrder(order),
      ].filter((line) => line !== null && line !== undefined).join("\n");
      return { subject, html, text, idempotencyKey: `order-${order.id}` };
    },

    // Its first line is what a phone's notification shows, so it carries the number, the total and how it's paid.
    telegram: (events) => {
      const withStock = stockToo(events);
      if (!events.orders) return withStock ? stockTelegram(alerts, order) : null;
      const shown = items.slice(0, MAX_ITEMS);
      const html = lines([
        `${team ? "☎️" : "🛒"} ${b(subject)}`,
        order.status === "new" && "Waiting for you to confirm it.",
        "",
        line("Customer", esc(clip(order.customer.name, 120))),
        line("Phone", code(order.customer.phone)),
        line("Address", esc(clip(order.customer.address, 400))),
        district && line("District", esc(district)),
        line("Area", esc(order.zone.name)),
        order.customer.note && line("Note", esc(clip(order.customer.note, 600))),
        "",
        line("Payment", cash ? esc(`${pay}: collect ${money(order.total)}`) : `${esc(pay)} · ${order.payment.trxId ? `TrxID ${code(order.payment.trxId)}` : "no transaction ID yet"}`),
        !cash && "⚠️ Check the money has arrived before you confirm it.",
        "",
        b("Items"),
        ...shown.map(([label, value]) => `• ${esc(label)}: ${esc(value)}`),
        items.length > shown.length && `…and ${items.length - shown.length} more`,
        ...totals.map(([label, value], i) => (i === totals.length - 1 ? b(`${label}: ${value}`) : esc(`${label}: ${value}`))),
        withStock && `\n📉 ${b("Stock running low")}\n${stockLines(alerts)}`,
        order.adminNote && `\n${line("Internal note", esc(clip(order.adminNote, 600)))}`,
      ]);
      return { subject, html, button: { label: "Open the order", url: adminOrder(order) } };
    },
  });
}

function stockEmail(alerts: StockAlert[], order: Order): Email {
  return {
    subject: stockSubject(alerts),
    html: layout({ title: "Stock running low", intro: `After order #${order.no}.`, body: stockHtml(alerts), button: { label: "Open products", href: absolute("/admin/products") } }),
    text: `Stock running low after order #${order.no}:\n${stockText(alerts)}\n\n${absolute("/admin/products")}`,
    idempotencyKey: `stock-${order.id}`,
  };
}

function stockTelegram(alerts: StockAlert[], order: Order): TelegramMessage {
  const subject = stockSubject(alerts);
  return { subject, html: `📉 ${b(subject)}\nAfter order #${esc(order.no)}.\n\n${stockLines(alerts)}`, button: { label: "Open products", url: absolute("/admin/products") } };
}

/** A buyer's review waiting to be approved. */
export function notifyReview(review: Review, productName: string) {
  const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
  const subject = `New review: ${stars} ${productName}`;
  later("review", {
    email: (events) =>
      events.reviews
        ? {
            subject,
            html: layout({
              title: "New review waiting for approval",
              body: rows([
                ["Product", productName],
                ["Rating", `${stars} (${review.rating}/5)`],
                ["From", `${review.name} · ${review.phoneHint}`],
                ["Order", `#${review.orderNo}`],
                ["Review", review.text],
              ]),
            }),
            text: `New review waiting for approval\n${productName}: ${stars}\nFrom ${review.name} (${review.phoneHint}), order #${review.orderNo}\n\n${review.text}`,
            idempotencyKey: `review-${review.id}-${review.productId}-${review.createdAt}`,
          }
        : null,
    telegram: (events) =>
      events.reviews
        ? {
            subject,
            html: lines([
              `⭐ ${b(subject)}`,
              "Waiting for your approval.",
              "",
              line("From", `${esc(clip(review.name, 120))} · ${esc(review.phoneHint)}`),
              line("Order", esc(`#${review.orderNo}`)),
              "",
              esc(clip(review.text, 2000)),
            ]),
          }
        : null,
  });
}

/** Feedback from the public page, waiting in Admin › Feedback. Sent with the review alerts' switch. */
export function notifyFeedback(feedback: FeedbackSubmission) {
  const video = feedback.kind === "video";
  const subject = `New ${video ? "video " : ""}feedback from ${feedback.name}`;
  const page = absolute("/admin/feedback");
  const words = video ? "A video. Watch it in the admin." : feedback.text;
  later("feedback", {
    email: (events) =>
      events.reviews
        ? {
            subject,
            html: layout({
              title: "New feedback waiting for approval",
              body: rows([
                ["From", `${feedback.name} · ${feedback.role}`],
                ["Order", feedback.orderNo ? `#${feedback.orderNo}` : "None given"],
                ["Feedback", words],
              ]),
              button: { label: "Review it", href: page },
            }),
            text: `New feedback waiting for approval\nFrom ${feedback.name} (${feedback.role})${feedback.orderNo ? `, order #${feedback.orderNo}` : ""}\n\n${words}\n\nReview it: ${page}`,
            idempotencyKey: `feedback-${feedback.id}`,
          }
        : null,
    telegram: (events) =>
      events.reviews
        ? {
            subject,
            html: lines([
              `💬 ${b(subject)}`,
              "Waiting for your approval.",
              "",
              line("From", `${esc(clip(feedback.name, 120))} · ${esc(clip(feedback.role, 120))}`),
              feedback.orderNo && line("Order", esc(`#${feedback.orderNo}`)),
              "",
              video ? "🎬 A video. Watch it in the admin." : esc(clip(feedback.text, 2000)),
            ]),
            button: { label: "Review it", url: page },
          }
        : null,
  });
}

/** What each parcel stage means for the team, for the stages worth an alert. Waiting and on-the-way aren't. */
const PARCEL_NEWS: Partial<Record<ShipmentStage, string>> = {
  delivered: "The courier delivered it.",
  partial: "The customer kept only part of it. Check what's coming back, and mark the order delivered when it's settled.",
  issue: "The courier has a problem with it: on hold, a failed attempt, or worse. Call the customer or the courier.",
  returning: "The courier is bringing it back. When it arrives, cancel the order to put its items back on the shelf, or book it again.",
  returned: "It's back with you. Cancel the order to put its items back on the shelf, or book it again.",
  cancelled: "The courier cancelled the parcel. Book it again, or cancel the order.",
};

/** A parcel reached a stage the team should know about. */
export function notifyShipment(order: Order, from: ShipmentStage, to: ShipmentStage) {
  const shipment = order.shipment;
  const said = PARCEL_NEWS[to];
  if (!shipment || !said || from === to) return;
  const news = to !== "delivered" ? said : order.status === "delivered" ? `${said} The order is marked delivered.` : `${said} The order is ${order.status} here, so check it.`;
  const courier = COURIER_NAME[shipment.courier].en;
  const last = shipment.events?.at(-1);
  const courierSays = `${shipment.status}${last?.note ? ` · ${last.note}` : ""}`;
  const collect = shipment.cod ? money(shipment.cod) : "Nothing (paid)";
  const subject = `${STAGE_LABEL[to]}: #${order.no} · ${courier}`;
  later("courier", {
    email: (events) =>
      events.couriers
        ? {
            subject,
            html: layout({
              title: `${STAGE_LABEL[to]}: #${order.no}`,
              intro: news,
              body: rows([
                ["Courier", `${courier} · ${shipment.consignmentId}`],
                ["Courier says", courierSays],
                ["Customer", `${order.customer.name} · ${order.customer.phone}`],
                ["Collect", collect],
              ]),
              button: { label: "Open the order", href: adminOrder(order) },
            }),
            text: `${STAGE_LABEL[to]}: #${order.no} (${courier} ${shipment.consignmentId})\n${news}\nCourier says: ${courierSays}\n${order.customer.name} · ${order.customer.phone}\n\n${adminOrder(order)}`,
            idempotencyKey: `parcel-${order.id}-${shipment.consignmentId}-${to}`,
          }
        : null,
    telegram: (events) =>
      events.couriers
        ? {
            subject,
            html: lines([
              `📦 ${b(subject)}`,
              esc(news),
              "",
              line("Courier", `${esc(courier)} · ${code(shipment.consignmentId)}`),
              line("Courier says", esc(clip(courierSays, 300))),
              line("Customer", `${esc(clip(order.customer.name, 120))} · ${code(order.customer.phone)}`),
              line("Collect", esc(collect)),
            ]),
            button: { label: "Open the order", url: adminOrder(order) },
          }
        : null,
  });
}

/** For the settings page's "Send a test email" button. */
export const testEmail = (): Email => ({
  subject: "Test email from Matir Taan",
  html: layout({ title: "Email alerts work", intro: "This is the test from Admin › Settings › Notifications.", body: `<p style="margin:0">New orders and the other alerts you switched on will arrive here.</p>`, button: { label: "Open the admin", href: absolute("/admin") } }),
  text: "Email alerts work. New orders and the other alerts you switched on will arrive here.",
});

/** For the settings page's "Send a test message" button. */
export const testTelegram = (): TelegramMessage => ({
  subject: "Test message from Matir Taan",
  html: `✅ ${b("Telegram alerts work")}\nThis is the test from Admin › Settings › Notifications. New orders and the other alerts you switched on will arrive in this chat.`,
  button: { label: "Open the admin", url: absolute("/admin") },
});
