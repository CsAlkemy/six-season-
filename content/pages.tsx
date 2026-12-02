import Link from "next/link";
import type { ReactElement, ReactNode } from "react";

import { postDate } from "@/lib/blog";
import { shopCategories } from "@/lib/categories";
import { isCash } from "@/lib/payments";
import { intlPhone, waNumber } from "@/lib/site";
import { t, taka } from "@/lib/i18n";
import { type DeliveryZone, type Lang, type Product, type Settings, SOCIAL_NAME, SOCIALS, type Text } from "@/lib/types";
import { pathIn } from "@/lib/paths";

/**
 * The store's plain pages: who we are, how to reach us, delivery and payment, returns and refunds, privacy. Google, Meta's and Google's ad
 * accounts and shoppers all look for them. They say only what the store already says elsewhere or what the code does;
 * the numbers (delivery fees and times, payment methods, the days to report a problem) come from the admin's settings.
 * The owner should read the wording once, particularly "If something is wrong", and change what isn't how the store works.
 */
export const PAGE_SLUGS = ["about", "contact", "delivery", "returns", "privacy"] as const;
export type PageSlug = (typeof PAGE_SLUGS)[number];

export interface PageContext {
  lang: Lang;
  settings: Settings;
  products: Product[];
}

export interface InfoPage {
  title: Text;
  /** The snippet in Google and shared links. */
  description: Text;
  /** schema.org's name for the kind of page. */
  schema: "AboutPage" | "ContactPage" | "WebPage";
  body: Record<Lang, (ctx: PageContext) => ReactNode>;
}

/** The day the privacy page's wording last changed. */
const PRIVACY_UPDATED = "2026-11-03";
/** The day the returns page's wording last changed; each order follows the policy of the day it was placed. */
const RETURNS_UPDATED = "2026-11-20";

const days = (n: number, lang: Lang) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));

/** "ঢাকা শহরের ভেতরে: ৳৭০ · ১–২ দিন · ৳১,০০০ এর বেশি অর্ডারে ফ্রি". */
function zoneLine(z: DeliveryZone, lang: Lang) {
  const d = t(lang);
  const parts = [z.fee === 0 ? d.free : taka(z.fee, lang), z.time[lang]];
  if (z.freeAbove > 0) parts.push(lang === "bn" ? `${taka(z.freeAbove, lang)} ${d.freeAbove}` : `${d.freeAbove} ${taka(z.freeAbove, lang)}`);
  return parts.filter(Boolean).join(" · ");
}

/** The ways to reach the store, as list items; only what the admin has filled in. */
function contactItems({ lang, settings }: PageContext) {
  const { phone, whatsapp, email, address, social } = settings.store;
  const bn = lang === "bn";
  return [
    phone && (
      <li key="phone">
        <strong>{bn ? "ফোন" : "Phone"}:</strong> <a href={`tel:${intlPhone(phone)}`}>{phone}</a>
      </li>
    ),
    whatsapp && (
      <li key="whatsapp">
        <strong>{bn ? "হোয়াটসঅ্যাপ" : "WhatsApp"}:</strong>{" "}
        <a href={`https://wa.me/${waNumber(whatsapp)}`} target="_blank" rel="noopener">
          {bn ? "মেসেজ দিন" : "Send a message"}
        </a>
      </li>
    ),
    email && (
      <li key="email">
        <strong>{bn ? "ইমেইল" : "Email"}:</strong> <a href={`mailto:${email}`}>{email}</a>
      </li>
    ),
    address[lang] && (
      <li key="address">
        <strong>{bn ? "ঠিকানা" : "Address"}:</strong> {address[lang]}
      </li>
    ),
    ...SOCIALS.filter((s) => social[s]).map((s) => (
      <li key={s}>
        <strong>{SOCIAL_NAME[s]}:</strong>{" "}
        <a href={social[s]} target="_blank" rel="noopener me">
          {social[s].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
        </a>
      </li>
    )),
  ].filter(Boolean);
}

/** Phone, WhatsApp and email only: where to send an order number and a photo of the problem. */
const reachItems = (ctx: PageContext) => contactItems(ctx).filter((item) => item && ["phone", "whatsapp", "email"].includes(String((item as ReactElement).key)));

/** "বিকাশ বা নগদ": the mobile wallets the store takes payments with (Settings › Payments), which refunds go back to. */
function wallets(settings: Settings, lang: Lang) {
  const names = settings.payments.methods.filter((m) => m.enabled && !isCash(m)).map((m) => m.name[lang]);
  const or = lang === "bn" ? " বা " : " or ";
  if (!names.length) return lang === "bn" ? "মোবাইল ব্যাংকিং (যেমন বিকাশ বা নগদ)" : "mobile wallet (bKash or Nagad, for example)";
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")}${or}${names.at(-1)}`;
}

export const PAGES: Record<PageSlug, InfoPage> = {
  about: {
    title: { bn: "আমাদের কথা", en: "About us" },
    description: {
      bn: "মাটির টান কী বিক্রি করে আর কেন: নিজেদের খামার ও চেনা কৃষকদের কাছ থেকে সরাসরি আনা খাঁটি ঘি, সরিষার তেল, খেজুরের গুড় আর দেশি ডিম।",
      en: "What Matir Taan sells and why: pure ghee, mustard oil, date-palm jaggery and deshi eggs, straight from our own farm and farmers we know.",
    },
    schema: "AboutPage",
    body: {
      bn: ({ products }) => (
        <>
          <p>{t("bn").about} ছোটবেলার সেই হারানো স্বাদ ফিরিয়ে দেওয়াই আমাদের কাজ।</p>
          <p>আজকাল বাজারে ভেজাল এত সাধারণ যে খাঁটি জিনিস চেনাই কঠিন। তাই আমরা নিজেদের খামার আর যে কৃষকদের নাম ধরে চিনি, তাদের কাছ থেকেই পণ্য আনি। মাঝখানে কোনো মধ্যস্বত্বভোগী নেই।</p>
          <h2>আমরা কী বিক্রি করি</h2>
          <ul>
            {shopCategories(products).map((c) => (
              <li key={c.id}>
                <Link href={pathIn("bn", `/c/${c.slug}`)}>{c.name.bn}</Link>
              </li>
            ))}
          </ul>
          <p>
            কোনটা খাঁটি, কীভাবে চিনবেন, কীভাবে রাখবেন আর কীভাবে রাঁধবেন, সবই লিখেছি <Link href={pathIn("bn", "/blog")}>মাটির কথা</Link>-য়।
          </p>
          <h2>আমরা যেভাবে কাজ করি</h2>
          <ul>
            <li>
              <strong>চেনা উৎস:</strong> নিজেদের খামার আর যে কৃষকদের আমরা নাম ধরে চিনি।
            </li>
            <li>
              <strong>খাঁটি:</strong> কোনো ভেজাল, রং বা প্রিজারভেটিভ নেই।
            </li>
            <li>
              <strong>ক্যাশ অন ডেলিভারি:</strong> পণ্য হাতে পেয়ে টাকা দিন।
            </li>
            <li>
              <strong>সরাসরি কথা:</strong> অর্ডার নিয়ে বা পণ্য নিয়ে প্রশ্ন থাকলে সরাসরি আমাদের সঙ্গে কথা বলুন।
            </li>
          </ul>
          <blockquote>
            <p>
              অর্ডার, ডেলিভারি বা যেকোনো প্রশ্নে <Link href={pathIn("bn", "/contact")}>যোগাযোগ</Link> করুন। ডেলিভারির চার্জ, সময় আর পেমেন্টের উপায় আছে <Link href={pathIn("bn", "/delivery")}>ডেলিভারি ও পেমেন্ট</Link> পাতায়, আর পণ্য বদল বা ফেরতের নিয়ম <Link href={pathIn("bn", "/returns")}>ফেরত ও রিফান্ড নীতি</Link> পাতায়।
            </p>
          </blockquote>
        </>
      ),
      en: ({ products }) => (
        <>
          <p>{t("en").about} Our job is to bring back the lost taste of childhood.</p>
          <p>Adulteration is so common in the market now that the real thing is hard to recognise. So we bring our products from our own farm and from farmers we know by name. There are no middlemen in between.</p>
          <h2>What we sell</h2>
          <ul>
            {shopCategories(products).map((c) => (
              <li key={c.id}>
                <Link href={pathIn("en", `/c/${c.slug}`)}>{c.name.en}</Link>
              </li>
            ))}
          </ul>
          <p>
            How to tell the real thing, keep it and cook it: we write it all up in <Link href={pathIn("en", "/blog")}>Notes from the soil</Link>.
          </p>
          <h2>How we work</h2>
          <ul>
            <li>
              <strong>Known sources:</strong> our own farm, and farmers we know by name.
            </li>
            <li>
              <strong>Pure:</strong> no adulteration, colour or preservatives.
            </li>
            <li>
              <strong>Cash on delivery:</strong> pay when it reaches you.
            </li>
            <li>
              <strong>Straight talk:</strong> questions about an order or a product go straight to us.
            </li>
          </ul>
          <blockquote>
            <p>
              For orders, delivery or any question, <Link href={pathIn("en", "/contact")}>contact us</Link>. Delivery charges, times and ways to pay are on the <Link href={pathIn("en", "/delivery")}>delivery &amp; payment</Link> page, and replacements and refunds on the <Link href={pathIn("en", "/returns")}>returns &amp; refunds</Link> page.
            </p>
          </blockquote>
        </>
      ),
    },
  },

  contact: {
    title: { bn: "যোগাযোগ", en: "Contact us" },
    description: {
      bn: "মাটির টান-এর ফোন, হোয়াটসঅ্যাপ, ইমেইল আর ঠিকানা। অর্ডার, ডেলিভারি বা পণ্য নিয়ে যেকোনো প্রশ্নে লিখুন বা ফোন করুন।",
      en: "Matir Taan's phone, WhatsApp, email and address. Write or call about an order, a delivery or a product.",
    },
    schema: "ContactPage",
    body: {
      bn: (ctx) => {
        const items = contactItems(ctx);
        return (
          <>
            <p>অর্ডার, ডেলিভারি বা পণ্য নিয়ে কোনো প্রশ্ন থাকলে আমাদের জানান। অর্ডার নিয়ে লিখলে অর্ডার নম্বরটা (যেমন MT-…) দিলে আমরা দ্রুত খুঁজে পাই।</p>
            {items.length > 0 ? <ul>{items}</ul> : <p>অর্ডার করলে আমরা আপনাকে ফোন করে নিশ্চিত করি।</p>}
            <p>
              ডেলিভারি আর পেমেন্টের তথ্য আছে <Link href={pathIn("bn", "/delivery")}>ডেলিভারি ও পেমেন্ট</Link> পাতায়, আর পণ্যে সমস্যা হলে কী করবেন তা <Link href={pathIn("bn", "/returns")}>ফেরত ও রিফান্ড নীতি</Link> পাতায়।
            </p>
          </>
        );
      },
      en: (ctx) => {
        const items = contactItems(ctx);
        return (
          <>
            <p>If you have a question about an order, a delivery or a product, tell us. When you write about an order, include its number (like MT-…) and we can find it quickly.</p>
            {items.length > 0 ? <ul>{items}</ul> : <p>When you place an order, we call you to confirm it.</p>}
            <p>
              Delivery and payment are on the <Link href={pathIn("en", "/delivery")}>delivery &amp; payment</Link> page, and what to do if something is wrong on the <Link href={pathIn("en", "/returns")}>returns &amp; refunds</Link> page.
            </p>
          </>
        );
      },
    },
  },

  delivery: {
    title: { bn: "ডেলিভারি ও পেমেন্ট", en: "Delivery & payment" },
    description: {
      bn: "মাটির টান-এর ডেলিভারি এলাকা, চার্জ ও সময়, পেমেন্টের উপায়, আর পণ্যে সমস্যা হলে কী করবেন।",
      en: "Matir Taan's delivery areas, charges and times, ways to pay, and what to do if something is wrong with your order.",
    },
    schema: "WebPage",
    body: {
      bn: ({ settings }) => {
        const zones = settings.delivery.zones.filter((z) => z.active);
        const methods = settings.payments.methods.filter((m) => m.enabled);
        const window = settings.returns.days;
        return (
          <>
            <h2>ডেলিভারি</h2>
            <p>অর্ডার করার পর আমরা ফোন করে নিশ্চিত করি, তারপর পণ্য পাঠাই। ডেলিভারির এলাকা, চার্জ আর সময় নিচে। সময়গুলো আনুমানিক।</p>
            <ul>
              {zones.map((z) => (
                <li key={z.id}>
                  <strong>{z.name.bn}:</strong> {zoneLine(z, "bn")}
                </li>
              ))}
            </ul>
            <h2>পেমেন্ট</h2>
            <ul>
              {methods.map((m) => (
                <li key={m.id}>
                  <strong>{m.name.bn}:</strong> {m.instructions.bn}
                </li>
              ))}
            </ul>
            <h2>পণ্যে সমস্যা হলে</h2>
            <p>
              ডেলিভারিম্যান থাকতেই পণ্য দেখে নিন। পণ্য ক্ষতিগ্রস্ত, নষ্ট বা ভুল এলে ছবিসহ আমাদের ফোন বা হোয়াটসঅ্যাপে জানান, আমরা পণ্য বদলে দেব বা টাকা ফেরত দেব।{" "}
              {window > 0 ? `পণ্য হাতে পাওয়ার ${days(window, "bn")} দিনের মধ্যে জানাতে হবে।` : "পণ্য হাতে পাওয়ার পর যত দ্রুত সম্ভব জানান।"} পুরো নিয়ম আছে{" "}
              <Link href={pathIn("bn", "/returns")}>ফেরত ও রিফান্ড নীতি</Link> পাতায়।
            </p>
            <p>
              ফোন, হোয়াটসঅ্যাপ আর ইমেইল পাবেন <Link href={pathIn("bn", "/contact")}>যোগাযোগ</Link> পাতায়।
            </p>
          </>
        );
      },
      en: ({ settings }) => {
        const zones = settings.delivery.zones.filter((z) => z.active);
        const methods = settings.payments.methods.filter((m) => m.enabled);
        const window = settings.returns.days;
        return (
          <>
            <h2>Delivery</h2>
            <p>After you order, we call to confirm it and then send it. The areas we deliver to, with the charge and time for each, are below. Times are estimates.</p>
            <ul>
              {zones.map((z) => (
                <li key={z.id}>
                  <strong>{z.name.en}:</strong> {zoneLine(z, "en")}
                </li>
              ))}
            </ul>
            <h2>Payment</h2>
            <ul>
              {methods.map((m) => (
                <li key={m.id}>
                  <strong>{m.name.en}:</strong> {m.instructions.en}
                </li>
              ))}
            </ul>
            <h2>If something is wrong</h2>
            <p>
              Check your order while the delivery person is there. If it arrives damaged, spoiled or not what you ordered, send us a photo by phone or WhatsApp and we'll replace it or refund you.{" "}
              {window > 0 ? `Tell us within ${window} ${window === 1 ? "day" : "days"} of receiving it.` : "Tell us as soon as you can after it arrives."} The full policy is on the{" "}
              <Link href={pathIn("en", "/returns")}>returns &amp; refunds</Link> page.
            </p>
            <p>
              Our phone, WhatsApp and email are on the <Link href={pathIn("en", "/contact")}>contact</Link> page.
            </p>
          </>
        );
      },
    },
  },

  returns: {
    title: { bn: "ফেরত ও রিফান্ড নীতি", en: "Returns & refunds" },
    description: {
      bn: "মাটির টান-এ পণ্য বদল, ফেরত আর টাকা ফেরতের নিয়ম: কখন জানাবেন, কীভাবে, আর টাকা কত দিনে পাবেন।",
      en: "How replacements, returns and refunds work at Matir Taan: when to tell us, how, and how soon the money comes back.",
    },
    schema: "WebPage",
    body: {
      bn: (ctx) => {
        const window = ctx.settings.returns.days;
        const reach = reachItems(ctx);
        return (
          <>
            <p>
              খাঁটি খাবার ঠিকঠাক আপনার হাতে পৌঁছানো আমাদের দায়িত্ব। পণ্যে সমস্যা হলে আমরা বদলে দিই বা টাকা ফেরত দিই। কখন, কীভাবে আর কত দিনে, সেটা নিচে। শেষ হালনাগাদ: {postDate(RETURNS_UPDATED, "bn")}।
            </p>
            <h2>ডেলিভারির সময় দেখে নিন</h2>
            <ul>
              <li>ডেলিভারিম্যান থাকতেই প্যাকেট খুলে দেখুন: বোতল বা বয়াম ভাঙা কি না, তেল বা ঘি গড়িয়ে পড়ছে কি না, ডিম ভাঙা কি না, আর যা অর্ডার করেছেন তা-ই এসেছে কি না।</li>
              <li>কিছু ভাঙা বা ভুল থাকলে সেটা না নিয়ে ডেলিভারিম্যানকে ফেরত দিন, অথবা নিয়ে সঙ্গে সঙ্গে ছবি তুলে আমাদের জানান। সেই পণ্যের দাম আপনাকে দিতে হবে না।</li>
            </ul>
            <h2>পরে সমস্যা পেলে</h2>
            <p>{window > 0 ? `পণ্য হাতে পাওয়ার ${days(window, "bn")} দিনের মধ্যে` : "পণ্য হাতে পাওয়ার পর যত দ্রুত সম্ভব"} আমাদের জানান, যদি:</p>
            <ul>
              <li>পণ্য নষ্ট বা খাওয়ার অযোগ্য হয়, যেমন গন্ধ, স্বাদ বা রং স্বাভাবিক না।</li>
              <li>অর্ডারের কোনো পণ্য না আসে, বা কম আসে।</li>
              <li>ভুল পণ্য আসে।</li>
            </ul>
            <p>এসব ক্ষেত্রে প্যাকেট খোলা হলেও আমরা দেখব। পণ্যটি ফেলে দেবেন না, আমাদের দেখার দরকার হতে পারে। ডিমের মতো তাড়াতাড়ি নষ্ট হওয়া পণ্যে সমস্যা পেলে পাওয়ার দিনই জানান।</p>
            <h2>মত বদলালে</h2>
            <p>
              {window > 0 ? `সিল না খোলা পণ্য (যেমন ঘি, তেল বা গুড়) হাতে পাওয়ার ${days(window, "bn")} দিনের মধ্যে ফেরত দিতে পারেন।` : "সিল না খোলা পণ্য মত বদলে ফেরত দিতে চাইলে আগে আমাদের সঙ্গে কথা বলুন।"} ফেরত পাঠানোর কুরিয়ার খরচ আপনার, আর প্রথম ডেলিভারির চার্জ ফেরত হয় না।
            </p>
            <p>খাবারের নিরাপত্তার জন্য খোলা বা কিছুটা ব্যবহার করা পণ্য, আর ডিম, মত বদলে ফেরত নেওয়া যায় না।</p>
            <h2>কীভাবে জানাবেন</h2>
            <ol>
              <li>অর্ডার নম্বর (যেমন MT-…) আর সমস্যার ছবি বা ভিডিও পাঠান{reach.length ? ":" : "।"}</li>
              <li>আমরা দেখে জানাব পণ্য বদলে দেব নাকি টাকা ফেরত দেব, আর কিছু ফেরত পাঠাতে হলে কীভাবে পাঠাবেন।</li>
              <li>আমাদের সঙ্গে কথা না বলে কোনো পণ্য পাঠাবেন না। না জানিয়ে পাঠানো পার্সেল আমাদের হাতে না-ও পৌঁছাতে পারে।</li>
            </ol>
            {reach.length > 0 ? <ul>{reach}</ul> : <p><Link href={pathIn("bn", "/contact")}>যোগাযোগ</Link> পাতায় আমাদের ফোন আর হোয়াটসঅ্যাপ পাবেন।</p>}
            <h2>বদল আর টাকা ফেরত</h2>
            <ul>
              <li>পণ্য ক্ষতিগ্রস্ত, নষ্ট বা ভুল হলে আমরা একই পণ্য আবার পাঠাই, অথবা আপনি চাইলে ডেলিভারি চার্জসহ পুরো টাকা ফেরত দিই। পণ্য আনা-নেওয়ার কুরিয়ার খরচ আমাদের।</li>
              <li>অর্ডারের কিছু অংশে সমস্যা হলে শুধু সেই অংশ বদলে দিই, বা তার টাকা ফেরত দিই।</li>
              <li>মত বদলে ফেরত দিলে, পণ্য সিল করা অবস্থায় আমাদের কাছে পৌঁছালে পণ্যের দাম ফেরত দিই।</li>
            </ul>
            <h2>টাকা কীভাবে, কবে পাবেন</h2>
            <ul>
              <li>টাকা যায় আপনার {wallets(ctx.settings, "bn")} নম্বরে। ক্যাশ অন ডেলিভারিতে দাম দিয়ে থাকলে যে নম্বর দেবেন, সেখানে পাঠাই।</li>
              <li>ফেরত ঠিক হওয়ার পর ৩ থেকে ৫ কর্মদিবসের মধ্যে টাকা পাঠাই।</li>
              <li>৫ কর্মদিবসের মধ্যে না পেলে অর্ডার নম্বরসহ আমাদের জানান।</li>
            </ul>
            <h2>অর্ডার বাতিল</h2>
            <p>পণ্য পাঠানোর আগে ফোন বা হোয়াটসঅ্যাপে জানিয়ে যেকোনো সময় অর্ডার বাতিল করতে পারেন, কোনো খরচ নেই। আগে টাকা দিয়ে থাকলে পুরোটা ওপরের নিয়মে ফেরত পাবেন।</p>
            <h2>এই নীতি বদলালে</h2>
            <p>নতুন নিয়ম তারিখসহ এই পাতায় দেব। কোনো অর্ডারে সেই নিয়মই চলবে, যা অর্ডার করার দিন এখানে ছিল।</p>
          </>
        );
      },
      en: (ctx) => {
        const window = ctx.settings.returns.days;
        const reach = reachItems(ctx);
        const within = `within ${window} ${window === 1 ? "day" : "days"} of receiving it`;
        return (
          <>
            <p>
              Getting pure food to you in good shape is our job. If something is wrong with an order, we replace it or refund you. Below is when, how and how soon. Last updated: {postDate(RETURNS_UPDATED, "en")}.
            </p>
            <h2>Check it at the door</h2>
            <ul>
              <li>Open the parcel while the delivery person is still there and check it: no broken bottle or jar, no ghee or oil leaking, no broken eggs, and what you ordered is what came.</li>
              <li>If something is broken or wrong, hand it back to the delivery person, or keep it, take a photo straight away and tell us. You don't pay for that item.</li>
            </ul>
            <h2>If you find a problem later</h2>
            <p>Tell us {window > 0 ? within : "as soon as you can after it arrives"} if:</p>
            <ul>
              <li>A product is spoiled or not fit to eat, for example its smell, taste or colour isn't right.</li>
              <li>Something in your order is missing, or there's less of it.</li>
              <li>You received the wrong product.</li>
            </ul>
            <p>We'll look into these even if the pack is open. Please don't throw the product away; we may need to see it. For things that spoil quickly, like eggs, tell us the same day.</p>
            <h2>If you change your mind</h2>
            <p>
              {window > 0 ? `You can return a product whose seal is unbroken (ghee, oil or gur, for example) ${within}.` : "If you'd like to return a sealed product because you've changed your mind, talk to us first."} You pay the courier to send it back, and the original delivery charge isn't refunded.
            </p>
            <p>To keep food safe, opened or partly used products, and eggs, can't be returned because of a change of mind.</p>
            <h2>How to tell us</h2>
            <ol>
              <li>Send your order number (like MT-…) and a photo or video of the problem{reach.length ? ":" : "."}</li>
              <li>We'll check and tell you whether we'll replace it or refund you, and how to send anything back if needed.</li>
              <li>Please don't send anything back before talking to us. A parcel sent without telling us may never reach us.</li>
            </ol>
            {reach.length > 0 ? <ul>{reach}</ul> : <p>Our phone and WhatsApp are on the <Link href={pathIn("en", "/contact")}>contact</Link> page.</p>}
            <h2>Replacements and refunds</h2>
            <ul>
              <li>If a product is damaged, spoiled or wrong, we send the same product again or, if you'd rather, refund the whole amount including delivery. We pay the courier both ways.</li>
              <li>If only part of an order has a problem, we replace or refund just that part.</li>
              <li>For a change-of-mind return, we refund the product's price once it reaches us still sealed.</li>
            </ul>
            <h2>How and when you're refunded</h2>
            <ul>
              <li>Refunds go to your {wallets(ctx.settings, "en")} number. If you paid cash on delivery, we send it to the number you give us.</li>
              <li>We send the money within 3 to 5 working days of agreeing the refund.</li>
              <li>If it hasn't arrived after 5 working days, tell us with your order number.</li>
            </ul>
            <h2>Cancelling an order</h2>
            <p>You can cancel any time before we send the order by calling us or messaging us on WhatsApp, at no cost. If you paid in advance, you get all of it back as above.</p>
            <h2>If this policy changes</h2>
            <p>We'll post the new version here with its date. Each order follows the policy that was here on the day it was placed.</p>
          </>
        );
      },
    },
  },

  privacy: {
    title: { bn: "গোপনীয়তা নীতি", en: "Privacy policy" },
    description: {
      bn: "মাটির টান আপনার কোন তথ্য নেয়, কেন নেয়, কার সঙ্গে ভাগ করে আর আপনি কী করতে পারেন।",
      en: "What information Matir Taan collects, why, who it's shared with and what you can do about it.",
    },
    schema: "WebPage",
    body: {
      bn: () => (
        <>
          <p>
            এই পাতায় বলা আছে অর্ডার ও অ্যাকাউন্টের জন্য আমরা আপনার কোন তথ্য নিই, কেন নিই আর সেটা নিয়ে আপনি কী করতে পারেন। শেষ হালনাগাদ: {postDate(PRIVACY_UPDATED, "bn")}।
          </p>
          <h2>আমরা কোন তথ্য নিই</h2>
          <ul>
            <li>
              <strong>অর্ডারের সময়:</strong> আপনার নাম, মোবাইল নম্বর, ডেলিভারির ঠিকানা আর (ঐচ্ছিক) বিশেষ নির্দেশনা।
            </li>
            <li>
              <strong>মোবাইল যাচাই:</strong> অর্ডার ও লগইনের সময় আপনার নম্বরে একটি কোড এসএমএস করা হয়।
            </li>
            <li>
              <strong>অ্যাকাউন্ট:</strong> নাম, মোবাইল নম্বর, শেষ ঠিকানা, আর আপনি পাসওয়ার্ড দিলে তার হ্যাশ করা রূপ। আমরা আপনার পাসওয়ার্ড দেখতে পাই না।
            </li>
            <li>
              <strong>রিভিউ:</strong> আপনার নাম, রেটিং আর লেখা প্রকাশ হয়। মোবাইল নম্বর প্রকাশ হয় না।
            </li>
            <li>
              <strong>পেমেন্ট:</strong> বিকাশ বা নগদে পাঠালে শুধু ট্রানজেকশন আইডি রাখি। কার্ড বা পিন আমরা চাই না, রাখিও না।
            </li>
            <li>
              <strong>আপনার ব্রাউজারে:</strong> কার্টে কী আছে তা আপনার ব্রাউজারেই থাকে। লগইন ধরে রাখতে একটি কুকি ব্যবহার হয়।
            </li>
            <li>
              <strong>সাইট ও বিজ্ঞাপনের পরিসংখ্যান:</strong> সাইট কেমন চলছে বুঝতে আমরা Google Analytics আর বিজ্ঞাপনের ফল মাপতে Meta Pixel ব্যবহার করতে পারি। এগুলো কুকি ব্যবহার করে এবং কোন পাতা দেখেছেন, কী কার্টে রেখেছেন, কী কিনেছেন সেই তথ্য নেয়। আপনার নাম, ফোন বা ঠিকানা এগুলোকে পাঠানো হয় না।
            </li>
          </ul>
          <h2>কেন নিই</h2>
          <p>অর্ডার নিশ্চিত করতে, পণ্য পৌঁছে দিতে, অর্ডারের খোঁজ দিতে আর সাইট ভালো করতে। আপনার তথ্য আমরা বিক্রি করি না।</p>
          <h2>কার সঙ্গে ভাগ করি</h2>
          <ul>
            <li>ডেলিভারির জন্য কুরিয়ার বা ডেলিভারি কর্মী (নাম, ফোন, ঠিকানা)।</li>
            <li>এসএমএস পাঠানোর সেবা (আপনার মোবাইল নম্বর)।</li>
            <li>ওয়েবসাইট চালানো ও তথ্য রাখার সেবা।</li>
            <li>চালু থাকলে Google ও Meta (ওপরের পরিসংখ্যানের তথ্য)।</li>
            <li>আইন বা আদালতের নির্দেশ থাকলে যতটুকু প্রয়োজন।</li>
          </ul>
          <h2>কতদিন রাখি</h2>
          <p>অর্ডার, হিসাব আর আইনের প্রয়োজনে যতদিন লাগে ততদিন।</p>
          <h2>আপনি কী করতে পারেন</h2>
          <p>
            আপনার তথ্য দেখতে, ঠিক করতে বা মুছে দিতে চাইলে <Link href={pathIn("bn", "/contact")}>আমাদের জানান</Link>। অ্যাকাউন্টে ঢুকে নাম আর ঠিকানা নিজেও বদলাতে পারেন। ব্রাউজারের সেটিংসে কুকি বন্ধ করা যায়।
          </p>
          <h2>এই নীতি বদলালে</h2>
          <p>বদলালে এই পাতায় নতুন তারিখসহ দেওয়া হবে।</p>
        </>
      ),
      en: () => (
        <>
          <p>
            This page says what information we collect for orders and accounts, why, and what you can do about it. Last updated: {postDate(PRIVACY_UPDATED, "en")}.
          </p>
          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>When you order:</strong> your name, mobile number, delivery address and (optionally) a delivery note.
            </li>
            <li>
              <strong>Mobile verification:</strong> when you order or log in, we text a code to your number.
            </li>
            <li>
              <strong>Your account:</strong> name, mobile number, last address and, if you set one, a hashed form of your password. We can't see your password.
            </li>
            <li>
              <strong>Reviews:</strong> your name, rating and text are shown. Your mobile number is not.
            </li>
            <li>
              <strong>Payment:</strong> if you pay by bKash or Nagad we keep only the transaction ID. We don't ask for or keep card details or PINs.
            </li>
            <li>
              <strong>In your browser:</strong> what's in your cart stays in your browser. A cookie keeps you logged in.
            </li>
            <li>
              <strong>Site and ad statistics:</strong> to see how the site is doing we may use Google Analytics, and to measure ads, the Meta Pixel. They use cookies and record which pages you viewed, what you added to your cart and what you bought. Your name, phone number and address are not sent to them.
            </li>
          </ul>
          <h2>Why</h2>
          <p>To confirm your order, deliver it, keep you updated about it and improve the site. We don't sell your information.</p>
          <h2>Who we share it with</h2>
          <ul>
            <li>A courier or delivery person, for delivery (name, phone, address).</li>
            <li>A text-message service (your mobile number).</li>
            <li>The services that run the website and store its data.</li>
            <li>Google and Meta, when switched on (the statistics above).</li>
            <li>Anyone the law or a court requires us to, to the extent it requires.</li>
          </ul>
          <h2>How long we keep it</h2>
          <p>As long as we need it for orders, accounts and the law.</p>
          <h2>What you can do</h2>
          <p>
            To see, correct or delete your information, <Link href={pathIn("en", "/contact")}>tell us</Link>. In your account you can also change your name and address yourself. Cookies can be switched off in your browser's settings.
          </p>
          <h2>If this changes</h2>
          <p>We'll post the new version here with its date.</p>
        </>
      ),
    },
  },
};
