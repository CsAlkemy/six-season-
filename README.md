# Matir Taan · মাটির টান

A small storefront for ghee, mustard oil, gur and eggs, in English at `/` and Bangla at `/bn`, and an admin at `/admin`.

**Two languages, one set of pages.** The store's pages are in `app/(store)/[lang]`. English addresses carry no language (`/p/khejur-gur`): `proxy.ts` serves them from `/en/…`, and sends old `/en/…` links to the same page without it. Bangla is at `/bn/…` (`/bn/p/khejur-gur`). Every link the store builds goes through `pathIn(lang, path)` (`lib/paths.ts`), so a Bangla page links to Bangla pages; links inside saved post and product text are rewritten the same way when shown (`lib/post-html.ts`). The header has a switch to the same page in the other language.

- **Next.js 16 + Tailwind 4.** Storefront pages are prerendered static HTML. The only client JS is the cart and checkout.
- **Vercel Blob** holds everything: `data/products.json`, `data/settings.json`, product photos and one JSON file per order under `orders/`. No database.
- **Admin** is server actions behind a password cookie (`proxy.ts` + `lib/session.ts`).
- **Customers** check out as guests or with an account (`/[lang]/account`, `lib/customers.ts`):
  - **Sign up** with name, mobile, password and, optionally, an email for password resets. **Log in** with mobile and password; 5 wrong tries lock the account for 15 minutes. Checkout has a log-in link that comes straight back to the cart, and a guest's order page offers to make an account.
  - **Forgot password**: a one-time link by email (30 minutes) when the account has one and email is set up (Resend, with the store's domain verified: Resend won't mail customers from `onboarding@resend.dev`). Otherwise the page sends them to the store's WhatsApp, and **Admin › Customers** makes a link (24 hours) to send to their number. Links are `/r/<token>`; the token moves into a cookie before any page loads, so it never reaches analytics.
  - **A number nobody has proven**: without SMS, anyone could register someone else's number. So an account made without a code shows only the orders placed while signed in to it, plus the ones it proves: placed as a guest on the same browser, or found by order number and mobile. Opening a WhatsApp reset link (sent to the number itself) or an SMS code proves the number, and then the account shows every order placed with it. Registering a number that only has guest details on it replaces them, so they can't be read that way.
  - A new password (changed in the profile, which asks for the current one, or reset) signs out every other device: sessions carry a print of the password.
  - **Track order** (`/[lang]/track`, a button in every page's footer): the order number and the mobile it was placed with open an order from anywhere, and the orders this browser can already open are listed there. Logging in brings that browser's guest orders on the same number into the account.
- **SMS is off** until `SMS_API_KEY` and `SMS_SENDER_ID` are set (`lib/sms.ts`). With them, guests verify their number by a 6-digit code before ordering (which also signs them in), and code login and signup come back. Without them nothing proves a number, so a guest's order joins that number's history but can't change an account's saved name or address, and guest orders are capped at 10 an hour per connection and 5 a day per number (`lib/throttle.ts`). Looking an order up by number is capped at 10 a day per mobile. Orders still start as New: call to confirm, as before, and cancel the fakes (their stock goes back).
- **Design tokens** follow Motherhood's setup (`app/globals.css`): a raw palette, then semantic roles (`bg-brand`, `text-fg-secondary`…). The colours come from the logo: soil `#463121` and leaf `#02BF64`.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```

With no `BLOB_READ_WRITE_TOKEN`, `npm run dev` keeps everything on disk instead: JSON in `.local-blob/` and uploaded photos in `public/local-uploads/` (both git-ignored), so products, settings, orders and the admin all work end to end. Production never does this and needs the Blob token. To use the real store locally, run `vercel env pull .env.local`.

## Deploy on Vercel (free Hobby plan)

1. Push this folder to GitHub and import it in Vercel.
2. **Storage → Create → Blob**, then connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`. Choose **public** access, because product photos are served straight from Blob.
3. Add the env vars `ADMIN_PASSWORD` and `ADMIN_SECRET` (`openssl rand -hex 32`). SMS is optional and off without `SMS_API_KEY` + `SMS_SENDER_ID` (see above). `DEMO_OTP` is no longer read; delete it if it's still set.
4. Deploy. Then **Settings → Domains**: add your domain and set the DNS records Vercel shows.
5. Open `/admin`, fill in **Settings** (phone, WhatsApp, delivery areas, payments) and update the products and photos.

## Admin

| Page | What it does |
| --- | --- |
| Orders | Newest first, filter by status, change status inline. A delivered order has an **Ask for a review** button: a WhatsApp message (in the customer's language) with a link to review each product |
| Customers | Everyone who has ordered, by mobile number, and everyone with an account: totals at the top (customers, repeat buyers, new in 30 days, with an account), tabs (All, Repeat buyers, With an account, Guests), search (name, mobile in Bangla or English digits, email, address, district), filters (district, last order: 30 days, 90 days, 90+ days ago, never), sort (latest order, most orders, most spent, newest, name), **Export CSV**, and ticked rows exported or their numbers copied. A customer's page has their orders and spending, details, every order with the number, **WhatsApp**, **+ New order** (filled in for them) and **Create link** for a password reset sent to that number on WhatsApp |
| Products | Add, edit, reorder, hide, mark out of stock. Photos are resized to 1200px WebP in the browser before upload. Also a **Category**, **More about this product** (a rich-text section under the buy box: where it's from, how to use and keep it, FAQs) and the product's own search title and description |
| Blog | Write and publish posts for মাটির কথা with a rich text editor (see **Blog** below) |
| Feedback | One table of everything customers sent and every card in the home page's carousel: tabs (All, Waiting for review, Showing, Hidden), search (name, profession, words, order number), filters (type, order found / not found / none), sort, 20 a page. A row opens a preview with the video and the order; Approve, Edit then approve, Reject, Show/Hide, Edit, Delete, a **Place** in the carousel (#1…), and ticked rows in bulk. **Copy feedback link** and **+ Add feedback** at the top. Every change saves at once |
| Settings | Store contact info, social pages, the home page's Google title and description, announcement bar, delivery zones (fee, free-above, time, and which districts each delivers to), **days to report a problem** (the returns promise), payment methods |

**Customer feedback** (Admin › Feedback, and `/feedback`, linked in the footer). Anyone with the link can send feedback, written (up to 280 characters) or a short upright video, with their name, profession, an optional photo and an optional order number, and must tick that the store may show it. Photos are shrunk in their browser and videos go straight to Blob, into `feedback-media/`, which the store never shows or resizes; each visitor can send 6 an hour (12 photos, 6 videos), and a filled honeypot gets thanks and nothing is kept. Each one waits in Admin › Feedback with the order it names looked up (whose order, and how far it got), and the team gets a Telegram or email alert (the "New reviews and feedback" switch). **Approve** copies the photo and video into `home/` and puts it first in the carousel, showing, keeping its order number and the day it came; **Edit, then approve** fixes a typo or adds the order number first; **Reject** deletes it and its files. The carousel (up to 30, saved in `settings.json`) is edited only on this page, and each change is made on the saved list, not the page's copy, so two open tabs or a Settings save can't undo one another. The code: `lib/feedback.ts`, `app/(store)/feedback/`, `app/api/feedback/upload/route.ts`, `app/admin/feedback/page.tsx`, `components/admin/feedback-table.tsx`.

**Delivery zones and the District field.** Checkout asks for the district (a search box: Dhaka city, Dhaka's upazilas Savar, Ashulia, Keraniganj, Dhamrai, Dohar and Nawabganj one by one, then the other 63 districts, in Bangla or English), filled in from the address as it's typed (`guessDistrict` in `lib/districts.ts`). The district picks the zone: the store ships three, **Inside Dhaka** (Dhaka city), **Dhaka district** (the six upazilas, Gazipur and Narayanganj) and **Outside Dhaka** (every other district), and zones that don't deliver to it are greyed out, so a Sylhet address can't take Dhaka city's rate. `placeOrder` checks the same rule. A zone lists its districts in Settings › Delivery & zones › Edit › **Delivers to**; a zone with none listed takes every district no other zone lists. Orders the team keys in can still use any zone, with a note when it isn't the usual one. Orders, alerts, the CSV export and the courier booking show the district, and the courier's address gets it added when the typed address doesn't name it.

**Telegram alerts** (Settings › Notifications, above email). The same alerts, posted by the store's own Telegram bot to the team's group the moment they happen, free. Make a bot with [@BotFather](https://t.me/BotFather) (`/newbot`), add it to the group (or open it and press Start, to get alerts on your own), paste its token, press **Find chats**, pick the group, save, and press **Send a test message**. Saving checks the token and the chat with Telegram first. Telegram has its own switches, so, say, orders can go to Telegram and courier news only by email. An order's first line (number, total, how it's paid) is what the phone's notification shows; the phone number and transaction ID tap to copy, and a button opens the order. A group Telegram upgrades to a supergroup gets a new ID; alerts follow it on their own (`lib/telegram.ts`).

**Email alerts** (Settings › Notifications). New orders (from the store and the ones the team creates, with the transaction ID to check for wallet and bank payments), stock running low or selling out, and new reviews, emailed to up to 5 addresses through [Resend](https://resend.com) (free: 3,000 emails a month, 100 a day). Paste a Resend API key, add where alerts go, and press **Send a test email**. Until your domain is verified at resend.com/domains, the sender is `onboarding@resend.dev`, and Resend then only delivers to the address you signed up with. The tab shows the last email sent and the last failure. Emails go out after the customer's page has answered (`after()` in `lib/notify.ts`), so a slow or broken mail service never holds up a checkout.

**Couriers** (Settings › Couriers). Steadfast, Pathao and CarryBee, each connected with its own keys from its merchant panel. The keys are checked with the courier before they're saved; Pathao and CarryBee then ask which pickup store to use. Pathao and CarryBee have a Sandbox switch for test keys (Pathao's sandbox takes about 20 seconds per answer; live is quick). Steadfast has no sandbox, so every parcel booked with it is real, and about ten tries with wrong keys block the server for a while.

| Where | What |
| --- | --- |
| Order page › Courier | **Book a parcel** once the order is confirmed: the courier (the default first), what to collect (the total for cash, 0 when prepaid), weight, the customer's details as the courier will see them, and a note for the rider. Pathao reads the city and zone from the address unless you pick them; CarryBee needs them and guesses them from the address. **Add tracking by hand** links a parcel booked in the courier's own panel. Then the parcel's status, charge, history, a **Tracking page** link (Pathao, CarryBee), **Refresh status**, and in its ⋯ menu **Cancel parcel** (CarryBee only, and only before pickup; it shows as cancelled once CarryBee confirms. Cancel Steadfast and Pathao parcels in their panels) and **Remove from this order** |
| Orders list | A Courier column with each parcel's stage, and **Refresh courier statuses** for every parcel still on its way (24 at a time) |
| Customer's order page | The courier and its parcel ID, and a link to the courier's tracking page where there is one |

What the courier says moves the order on: picked up → **Shipped** (Pathao, CarryBee; Steadfast never says when it's picked up, so mark those shipped yourself), delivered → **Delivered**. A parcel coming back, back with you, cancelled or stuck (on hold, a failed attempt, lost) never changes the order by itself: the order page says what to do, the team gets an email, and a shipped order whose parcel is coming back can be cancelled (its items go back on the shelf) or booked again. A booked parcel can't be booked twice, and while one booking is under way the same order can't be booked again; booking again after a cancel or a removal uses the invoice `MT-…-2`, as couriers want each one unique. When a courier doesn't answer in time, nobody knows if the parcel was made, so the message says to check its panel before trying again.

**Status updates** arrive by webhook at `/api/couriers/steadfast`, `/pathao` and `/carrybee`. Settings › Couriers shows each one's URL and secret to paste into that courier's panel (Steadfast: Callback URL and Auth token; Pathao: Webhook Integration, which checks for a 202 and its integration header; CarryBee: Webhook Setup). Each request is checked against its secret; updates that arrive late can't move a parcel backwards. Without webhooks, the status still updates when you open an order (if it's older than 15 minutes) or press Refresh. The code: `lib/couriers/` (one file per courier, `meta.ts` for the stages), `lib/shipping.ts`, `app/api/couriers/[courier]/route.ts`.

**Keys and private settings** (the Resend key, alert addresses, the Telegram bot token and chat, courier keys) aren't in `settings.json`, which anyone can read in the public Blob store. `lib/vault.ts` encrypts each one (AES-256-GCM, key derived from `ADMIN_SECRET`) into `private/`, and the admin only ever sees the last characters of a key. Changing `ADMIN_SECRET` makes them unreadable: the admin then says so, and the keys need entering again.

**Payments.** Cash on delivery is on by default, with an optional max order amount. bKash and Nagad (manual Send Money + TrxID) can be switched on once their wallet number is added. To add a method, extend `PaymentMethodId` in `lib/types.ts`, give it a default in `lib/defaults.ts` and a label in `lib/i18n.ts`.

Saving products or settings refreshes the static pages immediately.

## Search and sharing

Everything points at `https://www.matirtaan.com.bd` (`lib/site.ts`; set `SITE_URL` to move it), so Vercel previews and the bare domain never compete with it.

| What | Where |
| --- | --- |
| Canonical URL, and hreflang linking each page's English and Bangla versions (English for everyone else, `x-default`) | `alternates()` in `lib/site.ts`, called from each page's `generateMetadata` |
| Share images (1200×630 JPEG) for the home page and each product, with the photo, Bangla name and price | `app/(store)/[lang]/opengraph-image.ts`, `app/(store)/[lang]/p/[slug]/opengraph-image.ts`, drawn by `lib/og.ts` |
| Structured data: the store and site on the home page; each product's sizes, prices, stock, ratings, reviews and breadcrumb on its page | `lib/structured-data.ts` |
| The blog (মাটির কথা): each post's share image, `BlogPosting` data and breadcrumb, hreflang only for the languages it's written in | `app/(store)/[lang]/blog/`, see **Blog** below |
| Category pages (`/c/ghee` and `/bn/c/ghee`, `/mustard-oil`, `/khejur-gur`, `/deshi-eggs`): intro text, the products, the posts about them. A category with nothing to buy is a 404 and is left out of the sitemap | `lib/categories.ts` (the wording; add a category here), `app/[lang]/c/[slug]/page.tsx`. A product joins one in the admin; the four starter products are in theirs by id |
| About, Contact, Delivery & returns, Privacy (`/about` and `/bn/about` …), linked from the footer. Delivery fees and times, payment methods, contact details and the return window come from the admin's Settings, so they never go stale | `content/pages.tsx` (the wording: **read it once and change what isn't how the store works**), `app/[lang]/[page]/page.tsx` |
| The product's return policy for Google (`hasMerchantReturnPolicy`), only once Settings has a number of days above 0. Delivery isn't marked up: its charges depend on "inside Dhaka city", which schema.org can't say | `lib/structured-data.ts` |
| A Google Merchant Center product feed, one item per size: `/feeds/google` (English) or `/feeds/google?lang=bn` | `app/feeds/google/route.ts` |
| Each product's breadcrumb through its category, the posts that name it, and its own search title and description | `app/(store)/[lang]/p/[slug]/page.tsx` |
| `sitemap.xml` (both languages, with photos, posts dated) and `robots.txt` (everything but `/admin`) | `app/sitemap.ts`, `app/robots.ts` |
| App icons and `manifest.webmanifest` for "Add to Home screen" | `app/apple-icon.png`, `public/icon-*.png`, `app/manifest.ts` |

Cart and account pages are `noindex`. The admin's **Settings › Store details** feeds Google too: contact details and address, social pages (also linked in the footer), and an optional title and description for the home page.

**Share images and Bangla.** `next/og` can't shape Bangla (vowel signs land after their consonant, conjuncts come apart), so `lib/og.ts` shapes text with HarfBuzz (`harfbuzzjs`) into SVG paths and `sharp` rasterises the card. The fonts are in `assets/fonts/` (SIL Open Font License). `harfbuzzjs` is in `serverExternalPackages` so it can find its `.wasm` at runtime.

**After a deploy that changes the domain or launches the store:**

1. [Google Search Console](https://search.google.com/search-console): add a **Domain** property for `matirtaan.com.bd` (a TXT record at the DNS host), or a URL-prefix one verified with `GOOGLE_SITE_VERIFICATION`. Submit `https://www.matirtaan.com.bd/sitemap.xml`.
2. [Bing Webmaster Tools](https://www.bing.com/webmasters): import the site from Search Console, or verify with `BING_SITE_VERIFICATION`.
3. Check a product URL in Google's [Rich Results Test](https://search.google.com/test/rich-results), and a shared link in Facebook's [Sharing Debugger](https://developers.facebook.com/tools/debug/) (use **Scrape Again** after changing a product).
4. Create a [Google Business Profile](https://business.google.com) for the store with the website, and link the Facebook page back to the site.
5. [Google Merchant Center](https://merchants.google.com) (free listings in Google Shopping): confirm Bangladesh is offered when you sign up, claim the website, then **Products › Add › Scheduled fetch** with `https://www.matirtaan.com.bd/feeds/google` and set delivery charges for Dhaka and outside under **Shipping and returns**. Set **Days to report a problem** in the admin first so the return policy is on the product pages.

## Analytics and ads

Google Analytics 4 and the Meta (Facebook) Pixel, off until their IDs are set: `GA_MEASUREMENT_ID` (`G-…`) and `META_PIXEL_ID` (digits) in Vercel's environment variables, then redeploy. With neither set, no tag loads and nothing is sent. The admin is never tracked (it has its own layout).

| Shopper does | GA4 event | Pixel event | Fired from |
| --- | --- | --- | --- |
| Opens any page | `page_view` (GA4's own, on history changes) | `PageView` | `components/analytics.tsx`, `components/pixel-page-views.tsx` |
| Opens a product | `view_item` | `ViewContent` | `components/track-product-view.tsx` |
| Add to cart or Buy now | `add_to_cart` | `AddToCart` | `components/add-to-cart.tsx` |
| Opens checkout with items in the cart | `begin_checkout` | `InitiateCheckout` | `components/checkout.tsx` |
| Places an order | `purchase` | `Purchase` | `components/checkout.tsx` |

All events are in `lib/analytics.ts`: prices in BDT, product ids and sizes, and the order number (also the Pixel's event ID). No name, phone number or address is ever sent. The tags' small inline parts run before the page hydrates, so the first event of a visit isn't lost; the Google library loads after.

In GA4 keep **Enhanced measurement › Page changes based on browser history events** on (it is by default): the store changes pages without reloading. Mark `purchase` as a key event (**Admin › Events**), and add your own office or home IP under **Data filters** so your visits aren't counted. Check events live in GA4 **DebugView** and Meta's **Test events** tab (Events Manager) before running ads.

## Blog: মাটির কথা

`/blog` and `/bn/blog` (Notes from the soil; a post written in one language is only in that one), linked from the footer. Posts answer what people search for about the products ("খাঁটি ঘি চেনার উপায়"), and each ends with the cards of the products it's about, so a reader can order from the post.

**Writing a post:** Admin › Blog › New post.

| Part | What it does |
| --- | --- |
| Banner | Atop the post, on its card and in its share image. Without one, the first product's photo is used |
| Title, summary, text | Per language (বাংলা / English tabs). English is optional: a post with no English shows on the Bangla blog only |
| Text editor | Section and smaller headings, bold, italic, underline, lists, notes (the green box), divider, links and photos. Photos upload as they go in (button, paste or drop), shrunk to WebP; "Describe photo" sets the alt text Google Images reads |
| Products in this post | Their cards follow the post |
| Published | Off keeps it a draft only the admin sees. It's dated the day it first goes out; later edits mark it updated for Google |
| URL | English letters; empty uses the English title. Give Bangla-only posts one (e.g. `ilish-fry`) |

Posts are saved in `data/posts.json` beside the products, so a new post goes live without a deploy. The four in `content/blog/` show until the first save; after that the saved list is the blog. The editor is Tiptap (`components/admin/rich-text-editor.tsx`) and shows text with the storefront's own `.post-body` styles (`app/globals.css`), so it looks as it will on the blog. On save the HTML is cleaned on the server (`lib/post-html.ts`): only the editor's tags, safe links, and photos uploaded to the store (pasted pictures from other sites are dropped, so nothing is hotlinked). Photos a save or delete leaves unused are deleted from Blob.

Avoid health claims you can't source, and say where a home test isn't proof. Google ranks careful pages higher, and readers trust them more.

## Notes

- The server re-prices every order from the stored products and settings, so whatever the browser sends can't change the price.
- Order files live in the same public Blob store under unguessable random paths. For stricter privacy, move orders to a separate **private** Blob store.
- Customer and product copy lives in `lib/i18n.ts` (UI text) and `lib/defaults.ts` (starter products).
