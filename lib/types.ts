export type Lang = "bn" | "en";

/**
 * The language the storefront is in: English, at /en (old /bn addresses redirect there, next.config.ts). Content is
 * still kept in both, so the store can show Bangla where it helps: each product's Bangla name under its English one,
 * and the hero's sticker.
 */
export const STORE_LANG: Lang = "en";
export const STORE_LANGS: Lang[] = [STORE_LANG];
export const LANGS: Lang[] = ["bn", "en"];

/** Copy the storefront shows in both languages. */
export type Text = Record<Lang, string>;

/** Picks the placeholder colour for a product without a photo. */
export type Tone = "butter" | "mustard" | "soil" | "leaf";

/** Bangladesh's six seasons (ষড়ঋতু), in the order the Bangla year runs through them. */
export const SEASONS = ["grishma", "barsha", "sharat", "hemanta", "sheet", "basanta"] as const;
export type Season = (typeof SEASONS)[number];

/** One size of a product, e.g. 500 g at ৳950, with its own price and stock. */
export interface Variant {
  id: string;
  /**
   * The kind it is, when a product comes in more than one: "পাটালি গুড়" / "Patali". Sizes of one type share the same
   * words and sit together, so 1 kg Patali and 1 kg Jhola are two sizes. Missing when the product has no types.
   */
  type?: Text;
  /** "৫০০ গ্রাম" / "500 g". */
  label: Text;
  price: number;
  /** Struck-through "was" price; null hides it. */
  compareAt: number | null;
  /** Kept in step with stock wherever stock changes, so the storefront only ever reads this. */
  inStock: boolean;
  /** Units on hand; orders take from it and cancelling puts it back. Missing on older saves (in/out only). */
  stock?: number;
}

/** A product's types (ঝোলা, পাটালি, চকলেট গুড়), and its sizes across all of them. */
export const MAX_TYPES = 6;
export const MAX_SIZES = 24;

export interface Product {
  id: string;
  slug: string;
  name: Text;
  /** Pack size, e.g. "৫০০ গ্রাম" / "500 g". With sizes, the cheapest one in stock (the admin keeps it in step). */
  unit: Text;
  description: Text;
  /** With sizes, the cheapest one in stock. */
  price: number;
  /** Struck-through "was" price; null hides it. */
  compareAt: number | null;
  /** The sizes on sale; missing on older saves, where unit, price and inStock describe the one size. */
  variants?: Variant[];
  /** The cover photo: images[0], kept separately for older saves and the places that show one. */
  image: string | null;
  /** Up to MAX_PHOTOS photos, cover first. Missing on older saves. */
  images?: string[];
  /** Tiny blurred stand-ins for the photos above, by URL, shown while they load. Added when the storefront reads products; never saved. */
  blur?: Record<string, string>;
  tone: Tone;
  /** Seasons it's at its best in; the storefront lists it first and badges it then. Missing on older saves. */
  seasons?: Season[];
  /** One of lib/categories.ts, for its category page and the links to it; "" for none. Missing on older saves, where the starter products' ids stand in. */
  category?: string;
  /** One short line under the name on the home page's tiles: "দানাদার, সুগন্ধি". Missing or empty shows its sizes. */
  tagline?: Text;
  /** Longer text under the buy box (where it's from, how to use and keep it, what people ask): HTML from the editor, cleaned like a post's but with no photos. */
  details?: Text;
  /** The product's title and description in Google and shared links; empty uses its name and the start of its description. */
  seo?: { title: Text; description: Text };
  /**
   * What it's good for, in order, on the product page's winding path (components/benefits.tsx). Missing on older
   * saves, where its category's starter list stands in (lib/benefits.ts); empty shows no section.
   */
  benefits?: Benefit[];
  /** The photo in that section's circle (only the first is used); empty shows the category's drawing instead. */
  benefitPhotos?: string[];
  /** With sizes, true while any size is in stock. */
  inStock: boolean;
  /** Hidden from the storefront when false. */
  active: boolean;
  /** The admin flags a size as low at or under this many left. */
  lowStockAt?: number;
}

export const MAX_PHOTOS = 6;

/** The drawings a benefit can carry (components/benefit-icon.tsx). */
export const BENEFIT_ICONS = [
  "brain", "heart", "bone", "eye", "muscle", "gut", "energy", "vitamin", "shield", "clock",
  "flame", "drop", "taste", "leaf", "sprout", "sun", "sparkle", "jar", "egg",
] as const;
export type BenefitIcon = (typeof BENEFIT_ICONS)[number];

/** One benefit: a drawing in a round badge, a bold first line ("Complete protein") and a lighter second ("helps build muscle"). */
export interface Benefit {
  icon: BenefitIcon;
  title: Text;
  /** May be empty. */
  text: Text;
}

/** Four sit either side of the section's circle, so eight fill both sides. */
export const MAX_BENEFITS = 8;
/** The one photo in the circle; a list, as saves from the earlier design may hold two. */
export const MAX_BENEFIT_PHOTOS = 1;

export interface DeliveryZone {
  id: string;
  name: Text;
  fee: number;
  /** Orders at or over this ship free; 0 never does. */
  freeAbove: number;
  /** "১–২ দিন" / "1–2 days". */
  time: Text;
  active: boolean;
  /**
   * The districts (lib/districts.ts) this zone delivers to; empty or missing, every district no other zone lists. At
   * checkout the District field picks the zone, and zones that don't serve it can't be chosen.
   */
  districts?: string[];
}

/** A slug: "cod", "bkash", "nagad" ship with the store; the admin can add more (Rocket, Upay, a bank…). */
export type PaymentMethodId = string;

/** Cash is paid at the door; a wallet or a bank account is paid first and the shopper enters the transaction ID. */
export const PAYMENT_KINDS = ["cash", "wallet", "bank"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export interface PaymentMethod {
  id: PaymentMethodId;
  kind: PaymentKind;
  /** What customers and the team see: "bKash" / "বিকাশ". */
  name: Text;
  enabled: boolean;
  /** Where customers send money: a wallet number, or bank details. Empty for cash. */
  account: string;
  /** "Personal", "Merchant"… shown next to the number. */
  accountType: string;
  /** Orders over this can't use the method; 0 means no limit. */
  maxAmount: number;
  instructions: Text;
}

export const SOCIALS = ["facebook", "instagram", "youtube", "tiktok"] as const;
export type Social = (typeof SOCIALS)[number];
export const SOCIAL_NAME: Record<Social, string> = { facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" };

export interface Settings {
  store: {
    phone: string;
    /** Digits with the country code, e.g. 8801XXXXXXXXX (saving turns 01XXXXXXXXX into that; `waNumber` does the same for older saves). Empty hides the WhatsApp button. */
    whatsapp: string;
    email: string;
    address: Text;
    /** Thin bar above the header; empty hides it. */
    announcement: Text;
    /** Full links to the store's pages; empty ones are left out. Shown in the footer and given to search engines. */
    social: Record<Social, string>;
    /** The home page's title and description in Google and in shared links; empty uses the name and tagline. */
    seo: { title: Text; description: Text };
  };
  delivery: { zones: DeliveryZone[] };
  payments: { methods: PaymentMethod[] };
  /** What the delivery and returns page and Google's product data promise. */
  returns: {
    /** Days after delivery a shopper can report a damaged, spoiled or wrong item for a replacement or refund; 0 means none is promised yet. */
    days: number;
  };
  home: HomeSettings;
}

/** The storefront's home page: an optional hero, then product sections the admin curates, then everything. */
export interface HomeSettings {
  hero: {
    enabled: boolean;
    title: Text;
    subtitle: Text;
    /** Button text; empty hides the button. It scrolls to the products. */
    cta: Text;
    image: string | null;
    /** Up to 4 short reasons to buy, a checklist under the title. Claims the store stands behind; empty shows none. */
    points: Text[];
    /** A few words on a tilted sticker over the title ("খামার থেকে সরাসরি"), shown in Bangla on the English store; empty hides it. */
    badge: Text;
  };
  sections: HomeSection[];
  /** One real customer's words on the home page, as they wrote them (a Facebook comment, a message). */
  review: HomeReview;
  /** Customers' feedback, written or on video, in a carousel above the questions; in display order. */
  testimonials: Testimonial[];
  /** The store's own questions, after the ones the home page works out from the settings (delivery, payment, returns). */
  faq: FaqItem[];
}

export interface HomeReview {
  enabled: boolean;
  /** The store's one-line summary over it: "স্বাদ আর ডেলিভারি, দুটোতেই খুশি". */
  title: Text;
  /** The customer's words, unedited, in whatever language they wrote. */
  text: string;
  name: string;
  /** Where they said it: "Facebook", "WhatsApp"… */
  source: string;
  /** 1–5. */
  rating: number;
  /** Their profile picture, with their permission; null shows their initial. */
  avatar: string | null;
  /** Their photo of what they got; null leaves the quote full width. */
  photo: string | null;
  /** The product it's about: named on the photo and linked. "" for none. */
  productId: string;
}

/**
 * One customer's feedback for the home page's carousel: their words, or a video they sent (filmed upright, like a
 * phone's), with who they are. The admin adds only feedback a customer really gave, with their permission.
 */
export interface Testimonial {
  id: string;
  /** Shown on the store; off keeps it here, hidden. */
  enabled: boolean;
  kind: "text" | "video";
  name: string;
  /** What they do: "Teacher", "Home cook, Rajshahi". */
  role: string;
  /** Their photo; null shows their initials. */
  avatar: string | null;
  /** Their words, as they wrote them, in either language; "" for a video. */
  text: string;
  /** The video, for a video; null for written feedback. */
  video: string | null;
  /** A frame from the video, taken in the browser as it uploaded; null lets the video show its own first frame. */
  poster: string | null;
  /** The order it's about ("MT-261029-2565"), or "" for none; for the admin's table only. */
  orderNo?: string;
  /** When the customer sent it, or the admin added it; missing on cards from before this was kept. */
  receivedAt?: string;
}

/**
 * Feedback a customer sent from the public page (/feedback), waiting for the admin. Its photo and video sit in
 * feedback-media/ until it's approved: then they're copied into home/ and it joins the carousel as a Testimonial.
 */
export interface FeedbackSubmission {
  /** Counts down from 1e13 with the time it came, so the folder lists newest first. */
  id: string;
  kind: "text" | "video";
  name: string;
  role: string;
  avatar: string | null;
  text: string;
  video: string | null;
  poster: string | null;
  /** The order number they gave, as the store writes it ("MT-261029-2565"), or "" for none. */
  orderNo: string;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  question: Text;
  answer: Text;
}

export interface HomeSection {
  id: string;
  enabled: boolean;
  title: Text;
  subtitle: Text;
  /** In display order; hidden or deleted products are skipped. */
  productIds: string[];
}

export const ORDER_STATUSES = ["new", "confirmed", "packing", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** One step in an order's life, for the admin's timeline. */
export interface OrderEvent {
  status: OrderStatus;
  at: string;
  /** The cancel reason. */
  note?: string;
}

export interface OrderItem {
  productId: string;
  /** Missing on orders placed before products had sizes. */
  variantId?: string;
  name: string;
  unit: string;
  price: number;
  qty: number;
}

export const COURIERS = ["steadfast", "pathao", "carrybee"] as const;
export type CourierId = (typeof COURIERS)[number];

/**
 * Where a parcel stands, read from each courier's own words: waiting for pickup, on its way, needs a look (on hold, a
 * failed attempt, lost), delivered (all or part), coming back or back with the store, or cancelled before pickup.
 */
export const SHIPMENT_STAGES = ["booked", "in_transit", "issue", "delivered", "partial", "returning", "returned", "cancelled"] as const;
export type ShipmentStage = (typeof SHIPMENT_STAGES)[number];

/** A parcel booked with a courier for an order. */
export interface Shipment {
  courier: CourierId;
  consignmentId: string;
  /** Steadfast's short code, where the courier has one apart from the consignment ID. */
  trackingCode?: string;
  /** The courier's page where the customer can follow it, when there is one. */
  trackingUrl?: string;
  /** The invoice / merchant order ID the courier knows it by: the order number, plus "-2"… when booked again. */
  invoice: string;
  /** Taka the rider collects. */
  cod: number;
  /** The courier's charge, when it says. */
  fee?: number;
  /** The courier's own word for its state, e.g. "in_review", "Delivered", "order.picked". */
  status: string;
  stage: ShipmentStage;
  bookedAt: string;
  /** When the parcel's news last changed. */
  updatedAt: string;
  /** When the courier was last asked, so a parcel isn't asked about again on every open. */
  checkedAt?: string;
  /** Booked in the courier's own panel and only linked here. */
  manual?: boolean;
  /** The latest updates, newest last (at most 30). */
  events?: { at: string; status: string; note?: string }[];
}

/** One edit of an order by the team: when, and what changed, in words. */
export interface OrderEdit {
  at: string;
  changes: string;
}

export interface Order {
  /** Blob key; sorts newest first. */
  id: string;
  /** What the customer and courier see, e.g. MT-261027-4821. */
  no: string;
  createdAt: string;
  status: OrderStatus;
  lang: Lang;
  customer: { name: string; phone: string; address: string; note: string };
  /** lib/districts.ts id. Missing on orders placed before checkout asked for it. */
  district?: string;
  zone: { id: string; name: string };
  items: OrderItem[];
  subtotal: number;
  /** Taka the team took off the products on an order they keyed in; missing when none. `total` is already net of it. */
  discount?: number;
  deliveryFee: number;
  total: number;
  /** `name` and `kind` are a snapshot, so the order still reads right after the method is renamed or removed. Missing on older orders. */
  payment: { method: PaymentMethodId; trxId: string; name?: Text; kind?: PaymentKind };
  /** Where the order came from; missing on orders placed through the store. */
  source?: "admin";
  /** Missing on orders placed before the timeline existed. */
  history?: OrderEvent[];
  /** For the team only; the customer never sees it. */
  adminNote?: string;
  /** When its packing slip was last printed from the admin. */
  slipPrintedAt?: string;
  /** Changes the team made after it was placed, oldest first (at most 20). */
  edits?: OrderEdit[];
  /** True once the order's units came off stock, so cancelling knows to put them back. */
  stockTaken?: boolean;
  /** The parcel with a courier, once booked or linked. */
  shipment?: Shipment;
  /** Parcels cancelled or removed before this one, kept so their invoices aren't reused. */
  pastShipments?: Shipment[];
  /** Set while a courier booking is under way, so the same order isn't booked twice at once. */
  bookingSince?: string;
  /** Placed while signed in to the number's account: shown in that account even before its number is proven. */
  viaAccount?: boolean;
}

/** A shopper's account, keyed by their mobile number. A record without a password is only a guest's saved details. */
export interface Customer {
  phone: string;
  name: string;
  /** Last delivery address, filled into the next checkout. */
  address: string;
  /** Its district (lib/districts.ts id); missing until an order is placed with one. */
  district?: string;
  /** scrypt `salt:hash`; null until an account is made (guests, and shoppers who only ever verified by OTP). */
  password: string | null;
  /** Where a password reset link can go; optional. */
  email?: string;
  /**
   * The number is proven theirs: by an SMS code, or by opening a reset link the store sent to it on WhatsApp. Then the
   * account shows every order placed with the number. Unproven, only the ones placed while signed in or proven by the
   * order number. Missing on accounts from before, where a password means it was proven (only a code could set one).
   */
  phoneVerified?: boolean;
  /** Orders an unproven account may see besides its own: placed as a guest on this browser, or found by number. */
  claimed?: string[];
  createdAt: string;
  failedLogins?: number;
  lockedUntil?: number;
}

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** A buyer's review of a product; the store shows it once an admin approves it. */
export interface Review {
  /** Keyed hash of the reviewer's phone: one review per customer per product, and no number in the file. */
  id: string;
  productId: string;
  name: string;
  /** 1–5. */
  rating: number;
  text: string;
  status: ReviewStatus;
  createdAt: string;
  /** The delivered order that made them a buyer, for the admin. */
  orderNo: string;
  /** "017•••••821": enough for the admin to recognise the customer. */
  phoneHint: string;
  reply: { text: string; at: string } | null;
}
