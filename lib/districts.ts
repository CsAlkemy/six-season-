import type { DeliveryZone, Lang, Text } from "./types";

/**
 * Where a parcel goes, for the District field at checkout: Bangladesh's 64 districts, except that Dhaka is its city and
 * its upazilas one by one (Savar, Keraniganj…), since they ship at different rates. The delivery zone follows from
 * it, so an address outside Dhaka city can't take the city's rate. Nothing here touches the server, so the checkout,
 * the admin and placeOrder all use the same list and the same rules.
 */
export interface District {
  id: string;
  /** Short: "Savar". districtName() says "Savar, Dhaka" where the group alone would tell. */
  name: Text;
  /** Other spellings people type, and areas inside it. */
  aka?: string[];
  /** Also a division's name: in "Feni, Chattogram" it's the division, so another district named with it wins. */
  seat?: true;
  /** Dhaka's city and upazilas, listed first in their own group. */
  dhaka?: true;
}

export const DHAKA_CITY = "dhaka-city";

export const DISTRICTS: District[] = [
  { id: DHAKA_CITY, name: { en: "Dhaka city", bn: "ঢাকা শহর" }, dhaka: true },
  { id: "savar", name: { en: "Savar", bn: "সাভার" }, aka: ["hemayetpur", "aminbazar", "amin bazar", "হেমায়েতপুর", "আমিনবাজার"], dhaka: true },
  { id: "ashulia", name: { en: "Ashulia", bn: "আশুলিয়া" }, dhaka: true },
  { id: "keraniganj", name: { en: "Keraniganj", bn: "কেরানীগঞ্জ" }, aka: ["zinzira", "jinjira", "জিঞ্জিরা"], dhaka: true },
  { id: "dhamrai", name: { en: "Dhamrai", bn: "ধামরাই" }, dhaka: true },
  { id: "dohar", name: { en: "Dohar", bn: "দোহার" }, dhaka: true },
  { id: "nawabganj-dhaka", name: { en: "Nawabganj", bn: "নবাবগঞ্জ" }, dhaka: true },
  // Dhaka division
  { id: "faridpur", name: { en: "Faridpur", bn: "ফরিদপুর" } },
  { id: "gazipur", name: { en: "Gazipur", bn: "গাজীপুর" }, aka: ["tongi", "টঙ্গী"] },
  { id: "gopalganj", name: { en: "Gopalganj", bn: "গোপালগঞ্জ" } },
  { id: "kishoreganj", name: { en: "Kishoreganj", bn: "কিশোরগঞ্জ" }, aka: ["kishorganj"] },
  { id: "madaripur", name: { en: "Madaripur", bn: "মাদারীপুর" } },
  { id: "manikganj", name: { en: "Manikganj", bn: "মানিকগঞ্জ" } },
  { id: "munshiganj", name: { en: "Munshiganj", bn: "মুন্সিগঞ্জ" }, aka: ["munsiganj"] },
  { id: "narayanganj", name: { en: "Narayanganj", bn: "নারায়ণগঞ্জ" }, aka: ["fatullah", "siddhirganj", "ফতুল্লা", "সিদ্ধিরগঞ্জ"] },
  { id: "narsingdi", name: { en: "Narsingdi", bn: "নরসিংদী" }, aka: ["narsingdhi", "norsingdi", "narshingdi"] },
  { id: "rajbari", name: { en: "Rajbari", bn: "রাজবাড়ী" } },
  { id: "shariatpur", name: { en: "Shariatpur", bn: "শরীয়তপুর" } },
  { id: "tangail", name: { en: "Tangail", bn: "টাঙ্গাইল" } },
  // Chattogram division
  { id: "bandarban", name: { en: "Bandarban", bn: "বান্দরবান" } },
  { id: "brahmanbaria", name: { en: "Brahmanbaria", bn: "ব্রাহ্মণবাড়িয়া" }, aka: ["b baria", "bbaria", "brahmonbaria", "ব্রাক্ষণবাড়িয়া", "বি বাড়িয়া"] },
  { id: "chandpur", name: { en: "Chandpur", bn: "চাঁদপুর" } },
  { id: "chattogram", name: { en: "Chattogram", bn: "চট্টগ্রাম" }, aka: ["chittagong", "ctg", "chattagram", "চিটাগাং"], seat: true },
  { id: "cumilla", name: { en: "Cumilla", bn: "কুমিল্লা" }, aka: ["comilla", "kumilla"] },
  { id: "coxs-bazar", name: { en: "Cox's Bazar", bn: "কক্সবাজার" }, aka: ["coxsbazar", "cox bazar", "coxbazar"] },
  { id: "feni", name: { en: "Feni", bn: "ফেনী" } },
  { id: "khagrachhari", name: { en: "Khagrachhari", bn: "খাগড়াছড়ি" }, aka: ["khagrachari"] },
  { id: "lakshmipur", name: { en: "Lakshmipur", bn: "লক্ষ্মীপুর" }, aka: ["laxmipur", "lakshipur", "lakhsmipur", "লক্ষীপুর"] },
  { id: "noakhali", name: { en: "Noakhali", bn: "নোয়াখালী" } },
  { id: "rangamati", name: { en: "Rangamati", bn: "রাঙ্গামাটি" } },
  // Rajshahi division
  { id: "bogura", name: { en: "Bogura", bn: "বগুড়া" }, aka: ["bogra"] },
  { id: "chapai-nawabganj", name: { en: "Chapai Nawabganj", bn: "চাঁপাইনবাবগঞ্জ" }, aka: ["chapainawabganj", "chapai", "চাঁপাই নবাবগঞ্জ", "চাঁপাই"] },
  { id: "joypurhat", name: { en: "Joypurhat", bn: "জয়পুরহাট" }, aka: ["jaipurhat"] },
  { id: "naogaon", name: { en: "Naogaon", bn: "নওগাঁ" }, aka: ["noagaon", "nowgaon"] },
  { id: "natore", name: { en: "Natore", bn: "নাটোর" } },
  { id: "pabna", name: { en: "Pabna", bn: "পাবনা" } },
  { id: "rajshahi", name: { en: "Rajshahi", bn: "রাজশাহী" }, seat: true },
  { id: "sirajganj", name: { en: "Sirajganj", bn: "সিরাজগঞ্জ" } },
  // Khulna division
  { id: "bagerhat", name: { en: "Bagerhat", bn: "বাগেরহাট" } },
  { id: "chuadanga", name: { en: "Chuadanga", bn: "চুয়াডাঙ্গা" } },
  { id: "jashore", name: { en: "Jashore", bn: "যশোর" }, aka: ["jessore", "যশোহর"] },
  { id: "jhenaidah", name: { en: "Jhenaidah", bn: "ঝিনাইদহ" }, aka: ["jhenaidaha", "jhenidah"] },
  { id: "khulna", name: { en: "Khulna", bn: "খুলনা" }, seat: true },
  { id: "kushtia", name: { en: "Kushtia", bn: "কুষ্টিয়া" } },
  { id: "magura", name: { en: "Magura", bn: "মাগুরা" } },
  { id: "meherpur", name: { en: "Meherpur", bn: "মেহেরপুর" } },
  { id: "narail", name: { en: "Narail", bn: "নড়াইল" } },
  { id: "satkhira", name: { en: "Satkhira", bn: "সাতক্ষীরা" } },
  // Barishal division
  { id: "barguna", name: { en: "Barguna", bn: "বরগুনা" } },
  { id: "barishal", name: { en: "Barishal", bn: "বরিশাল" }, aka: ["barisal"], seat: true },
  { id: "bhola", name: { en: "Bhola", bn: "ভোলা" } },
  { id: "jhalokati", name: { en: "Jhalokati", bn: "ঝালকাঠি" }, aka: ["jhalakati", "jhalokathi", "jhalkathi"] },
  { id: "patuakhali", name: { en: "Patuakhali", bn: "পটুয়াখালী" } },
  { id: "pirojpur", name: { en: "Pirojpur", bn: "পিরোজপুর" } },
  // Sylhet division
  { id: "habiganj", name: { en: "Habiganj", bn: "হবিগঞ্জ" }, aka: ["hobiganj"] },
  { id: "moulvibazar", name: { en: "Moulvibazar", bn: "মৌলভীবাজার" }, aka: ["moulvi bazar", "maulvibazar", "moulavibazar"] },
  { id: "sunamganj", name: { en: "Sunamganj", bn: "সুনামগঞ্জ" } },
  { id: "sylhet", name: { en: "Sylhet", bn: "সিলেট" }, seat: true },
  // Rangpur division
  { id: "dinajpur", name: { en: "Dinajpur", bn: "দিনাজপুর" } },
  { id: "gaibandha", name: { en: "Gaibandha", bn: "গাইবান্ধা" } },
  { id: "kurigram", name: { en: "Kurigram", bn: "কুড়িগ্রাম" } },
  { id: "lalmonirhat", name: { en: "Lalmonirhat", bn: "লালমনিরহাট" } },
  { id: "nilphamari", name: { en: "Nilphamari", bn: "নীলফামারী" } },
  { id: "panchagarh", name: { en: "Panchagarh", bn: "পঞ্চগড়" }, aka: ["panchagar"] },
  { id: "rangpur", name: { en: "Rangpur", bn: "রংপুর" }, seat: true },
  { id: "thakurgaon", name: { en: "Thakurgaon", bn: "ঠাকুরগাঁও" }, aka: ["thakurgoan"] },
  // Mymensingh division
  { id: "jamalpur", name: { en: "Jamalpur", bn: "জামালপুর" } },
  { id: "mymensingh", name: { en: "Mymensingh", bn: "ময়মনসিংহ" }, aka: ["mymenshingh", "maimansingh"], seat: true },
  { id: "netrokona", name: { en: "Netrokona", bn: "নেত্রকোনা" }, aka: ["netrakona"] },
  { id: "sherpur", name: { en: "Sherpur", bn: "শেরপুর" } },
];

const BY_ID = new Map(DISTRICTS.map((d) => [d.id, d]));

export const isDistrict = (id: unknown): id is string => typeof id === "string" && BY_ID.has(id);
export const findDistrict = (id: string | undefined) => (id ? BY_ID.get(id) : undefined);
/** "Sylhet", "Dhaka city", or "Savar, Dhaka" for a Dhaka upazila; "" for none. */
export function districtName(id: string | undefined, lang: Lang): string {
  const entry = findDistrict(id);
  if (!entry) return "";
  return entry.dhaka && entry.id !== DHAKA_CITY ? `${entry.name[lang]}, ${lang === "bn" ? "ঢাকা" : "Dhaka"}` : entry.name[lang];
}

/** The list in the order people look for it: Dhaka's city and upazilas, then every other district A to Z. */
export function districtGroups(lang: Lang): { dhaka: District[]; others: District[] } {
  const order = new Intl.Collator(lang === "bn" ? "bn" : "en").compare;
  return {
    dhaka: DISTRICTS.filter((d) => d.dhaka),
    others: DISTRICTS.filter((d) => !d.dhaka).sort((a, b) => order(a.name[lang], b.name[lang])),
  };
}

/** One flat list with full names, for the admin's checkbox list. */
export function districtOptions(lang: Lang): { id: string; label: string }[] {
  const { dhaka, others } = districtGroups(lang);
  return [...dhaka, ...others].map((d) => ({ id: d.id, label: districtName(d.id, lang) }));
}

/** The district picker's search: names in either script and other spellings, those starting with the query first. */
export function searchDistricts(query: string, lang: Lang): District[] {
  const q = normalize(query).trim();
  if (!q) return [];
  const { dhaka, others } = districtGroups(lang);
  const scored = [...dhaka, ...others].flatMap((d) => {
    const words = [d.name.en, d.name.bn, ...(d.aka ?? [])].map((w) => normalize(w).trim());
    const rank = words.some((w) => w.startsWith(q)) ? 0 : words.some((w) => w.includes(q)) ? 1 : -1;
    return rank < 0 ? [] : [{ d, rank }];
  });
  return scored.sort((a, b) => a.rank - b.rank).map((x) => x.d);
}

/* Delivery zones */

/**
 * The active zones that deliver to a district: the ones that list it, or else the ones that list no districts (they
 * take every district no other zone lists). With the store's three zones: Dhaka city → Inside Dhaka; Savar, Gazipur →
 * Dhaka district; Sylhet → Outside Dhaka.
 */
export function zonesFor<Z extends Pick<DeliveryZone, "districts" | "active">>(zones: Z[], district: string): Z[] {
  const active = zones.filter((z) => z.active);
  const listing = active.filter((z) => z.districts?.includes(district));
  return listing.length ? listing : active.filter((z) => !z.districts?.length);
}

/** Dhaka's upazilas and the two districts that run into the city: one rate between the city's and the rest. */
export const AROUND_DHAKA = ["savar", "ashulia", "keraniganj", "dhamrai", "dohar", "nawabganj-dhaka", "gazipur", "narayanganj"];

export const DHAKA_DISTRICT_ZONE: DeliveryZone = {
  id: "dhaka-district",
  name: { bn: "ঢাকা জেলা", en: "Dhaka district" },
  fee: 100,
  freeAbove: 0,
  time: { bn: "২–৩ দিন", en: "2–3 days" },
  active: true,
  districts: AROUND_DHAKA,
};

/**
 * Zones saved before zones had districts: the store's own "dhaka" zone was always Dhaka city, and the Dhaka district
 * zone goes in after it. Saving the delivery settings gives every zone its list (empty for "every other district"),
 * and from then on the admin's zones stand as saved, even with Dhaka district removed. Until then this runs on every
 * read, so a cached copy of the settings from any earlier version still comes out with the three zones.
 */
export function withCoverage(zones: DeliveryZone[]): DeliveryZone[] {
  if (zones.every((z) => Array.isArray(z.districts))) return zones;
  const city = zones.findIndex((z) => z.id === "dhaka");
  if (city < 0) return zones;
  const marked = zones.map((z, i) => (i === city && !z.districts ? { ...z, districts: [DHAKA_CITY] } : z));
  if (!zones.some((z) => z.id === DHAKA_DISTRICT_ZONE.id)) marked.splice(city + 1, 0, DHAKA_DISTRICT_ZONE);
  return marked;
}

/* Reading a typed address */

/** Dhaka city's areas, for an address that names the area but not "Dhaka". */
const CITY_AREAS = [
  "dhanmondi", "mirpur", "uttara", "gulshan", "banani", "baridhara", "mohammadpur", "mohakhali", "tejgaon", "farmgate",
  "karwan bazar", "kawran bazar", "kawranbazar", "motijheel", "paltan", "ramna", "shahbag", "shahbagh", "moghbazar",
  "mogbazar", "malibagh", "rampura", "badda", "banasree", "banashree", "khilgaon", "basabo", "jatrabari", "demra",
  "sayedabad", "wari", "sutrapur", "lalbagh", "hazaribagh", "kamrangirchar", "azimpur", "new market", "elephant road",
  "kalabagan", "panthapath", "green road", "lalmatia", "shyamoli", "adabor", "agargaon", "kafrul", "pallabi",
  "dhaka cantonment", "khilkhet", "nikunja", "bashundhara", "vatara", "bhatara", "uttarkhan", "dakshinkhan",
  "dakkhinkhan", "turag", "kuril", "niketan", "shantinagar", "kakrail", "eskaton", "gendaria", "shyampur", "kadamtali",
  "mugda", "sabujbagh", "shahjahanpur", "gabtoli", "sadarghat", "aftabnagar", "hatirpool", "jigatola", "rayer bazar",
  "ধানমন্ডি", "মিরপুর", "উত্তরা", "গুলশান", "বনানী", "বারিধারা", "মোহাম্মদপুর", "মহাখালী", "তেজগাঁও", "ফার্মগেট",
  "কারওয়ান বাজার", "মতিঝিল", "পল্টন", "রমনা", "শাহবাগ", "মগবাজার", "মালিবাগ", "রামপুরা", "বাড্ডা", "বনশ্রী", "খিলগাঁও",
  "বাসাবো", "যাত্রাবাড়ী", "ডেমরা", "সায়েদাবাদ", "ওয়ারী", "সূত্রাপুর", "লালবাগ", "হাজারীবাগ", "কামরাঙ্গীরচর", "আজিমপুর",
  "নিউ মার্কেট", "কলাবাগান", "লালমাটিয়া", "শ্যামলী", "আদাবর", "আগারগাঁও", "কাফরুল", "পল্লবী", "খিলক্ষেত", "নিকুঞ্জ",
  "বসুন্ধরা", "ভাটারা", "দক্ষিণখান", "উত্তরখান", "তুরাগ", "কুড়িল", "শান্তিনগর", "কাকরাইল", "গেন্ডারিয়া", "শ্যামপুর",
  "কদমতলী", "মুগদা", "সবুজবাগ", "শাহজাহানপুর", "গাবতলী", "সদরঘাট", "আফতাবনগর", "জিগাতলা", "রায়েরবাজার",
];

/** Dhaka's upazilas by post code, for "Dhaka-1340" with no name. */
const UPAZILA_POST: [number, number, string][] = [
  [1310, 1313, "keraniganj"],
  [1320, 1325, "nawabganj-dhaka"],
  [1330, 1334, "dohar"],
  [1340, 1349, "savar"],
  [1350, 1351, "dhamrai"],
];

const BANGLA = /[ঀ-৿]/;

/**
 * Lower case, Bangla digits as ASCII, Bangla's interchangeable spellings made one (ী/ি, ূ/ু, ণ/ন, ং/ঙ, ঙ্গ/ঙ, no
 * chandrabindu or nukta), and anything else a single space, padded: " house 12 dhaka 1207 ".
 */
function normalize(text: string): string {
  const plain = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/['’`]/g, "")
    .replace(/gonj/g, "ganj")
    .replace(/[\u0981\u09BC]/g, "")
    .replace(/\u09C0/g, "\u09BF")
    .replace(/\u09C2/g, "\u09C1")
    .replace(/\u09A3/g, "\u09A8")
    .replace(/\u0982/g, "\u0999")
    .replace(/\u0999(\u09CD\u0997|\u0997)/g, "\u0999")
    .replace(/[^a-z0-9\u0980-\u09FF]+/g, " ")
    .trim();
  return ` ${plain} `;
}

/** Where a word sits in the address: English as a whole word, Bangla at a word's start (it takes endings: ঢাকায়, সিলেটের). */
function find(text: string, word: string): number {
  const w = normalize(word).trimEnd();
  return text.indexOf(BANGLA.test(w) ? w : `${w} `);
}

const wordsOf = (d: District) => [d.name.en, d.name.bn, ...(d.aka ?? [])];
/** The 63 districts besides Dhaka, by name. */
const NAMES = new Map(DISTRICTS.filter((d) => !d.dhaka).map((d) => [d.id, wordsOf(d)]));
/** Dhaka's upazilas, by name. */
const UPAZILAS = DISTRICTS.filter((d) => d.dhaka && d.id !== DHAKA_CITY);

/**
 * The district an address names, as a first guess for the District field, or null when it doesn't say or says two.
 * A district's own name wins over an area's ("Mirpur, Kushtia" is Kushtia); a division named with one of its districts
 * is the division ("Feni, Chattogram" is Feni); and within Dhaka, an upazila's name or post code tells it from the city.
 */
export function guessDistrict(address: string): string | null {
  let text = normalize(address);
  let named: string[] = [];
  for (const [id, words] of NAMES) {
    for (const word of words) {
      const at = find(text, word);
      if (at < 0) continue;
      if (!named.includes(id)) named.push(id);
      // So "Chapai Nawabganj" isn't read again as Dhaka's Nawabganj.
      text = `${text.slice(0, at)} ${text.slice(at + normalize(word).trimEnd().length)}`;
    }
  }
  if (named.length > 1) named = named.filter((id) => !BY_ID.get(id)?.seat);
  if (named.length === 1) return named[0]!;
  if (named.length > 1) return null;

  let upazilas = UPAZILAS.filter((d) => wordsOf(d).some((word) => find(text, word) >= 0)).map((d) => d.id);
  // Ashulia is in Savar: "Ashulia, Savar" is Ashulia.
  if (upazilas.length === 2 && upazilas.includes("ashulia") && upazilas.includes("savar")) upazilas = ["ashulia"];
  const post = Number(text.match(/ (?:dhaka|ঢাকা)\S* (\d{4}) /)?.[1]);
  if (!upazilas.length) upazilas = UPAZILA_POST.filter(([from, to]) => post >= from && post <= to).map(([, , id]) => id);
  const city = CITY_AREAS.some((word) => find(text, word) >= 0) || (post >= 1000 && post <= 1236);
  if (upazilas.length > 1 || (upazilas.length && city)) return null;
  if (upazilas.length) return upazilas[0]!;
  if (city || find(text, "dhaka") >= 0 || find(text, "ঢাকা") >= 0) return DHAKA_CITY;
  return null;
}

/** The address with its place at the end, for a courier's label, unless it already says so: "…, Savar, Dhaka". */
export function withDistrict(address: string, district: string | undefined, lang: Lang): string {
  const entry = findDistrict(district);
  if (!entry) return address;
  const text = normalize(address);
  const says = (words: string[]) => words.some((word) => find(text, word) >= 0);
  const missing = entry.dhaka
    ? [entry.id !== DHAKA_CITY && !says(wordsOf(entry)) && entry.name[lang], !says(["dhaka", "ঢাকা"]) && (lang === "bn" ? "ঢাকা" : "Dhaka")]
    : [!says(wordsOf(entry)) && entry.name[lang]];
  const add = missing.filter(Boolean);
  return add.length ? `${address.trim().replace(/[\s,।]+$/, "")}, ${add.join(", ")}` : address;
}
