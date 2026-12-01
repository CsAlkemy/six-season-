import { categoryOf } from "./categories";
import type { Benefit, BenefitIcon, Product } from "./types";

const b = (icon: BenefitIcon, bn: [string, string], en: [string, string]): Benefit => ({ icon, title: { bn: bn[0], en: en[0] }, text: { bn: bn[1], en: en[1] } });

/**
 * A first list for each starter category, until the owner saves their own (Products › Benefits). Kept to what is
 * known of the food itself (what it contains, how it cooks) and what the store already says of its own (no additives,
 * no added sugar, collected daily); no promises to cure or prevent anything.
 */
const STARTER: Record<string, Benefit[]> = {
  ghee: [
    b("flame", ["উচ্চ তাপে রান্নায়", "সহজে পোড়ে না"], ["Cooks at high heat", "without burning easily"]),
    b("vitamin", ["ভিটামিন A ও E", "প্রাকৃতিকভাবে আছে"], ["Vitamins A and E", "naturally present"]),
    b("gut", ["বিউটিরিক অ্যাসিড", "অন্ত্রের জন্য ভালো"], ["Butyric acid", "good for the gut"]),
    b("drop", ["ল্যাকটোজ", "প্রায় নেই বললেই চলে"], ["Almost no lactose", "the milk solids are cooked out"]),
    b("energy", ["দ্রুত শক্তি", "জোগায়"], ["Dense energy", "a little goes a long way"]),
    b("taste", ["খাবারের স্বাদ", "আর ঘ্রাণ বাড়ায়"], ["More flavour", "in rice, dal and pitha"]),
    b("jar", ["ফ্রিজ ছাড়াই", "অনেক দিন ভালো থাকে"], ["Keeps well", "even out of the fridge"]),
    b("leaf", ["কোনো ভেজাল", "বা রং নেই"], ["No additives", "and no colour"]),
  ],
  "mustard-oil": [
    b("heart", ["ভালো চর্বি", "মনোআনস্যাচুরেটেড ফ্যাট বেশি"], ["Mostly good fats", "high in monounsaturated fat"]),
    b("drop", ["ওমেগা-৩ ও ওমেগা-৬", "ফ্যাটি অ্যাসিড আছে"], ["Omega-3 and omega-6", "fatty acids"]),
    b("flame", ["উচ্চ তাপে", "ভাজার উপযোগী"], ["Made for frying", "it takes high heat"]),
    b("vitamin", ["ভিটামিন E", "প্রাকৃতিকভাবে আছে"], ["Vitamin E", "naturally present"]),
    b("taste", ["ভর্তা আর মাছে", "আসল ঝাঁঝ আনে"], ["The real kick", "in bhorta and fish curry"]),
    b("leaf", ["কাঠের ঘানিতে ভাঙা", "ঘ্রাণ থাকে অটুট"], ["Wooden-ghani pressed", "so the aroma stays"]),
    b("sparkle", ["গায়ে ও চুলে", "মাখার চেনা তেল"], ["An old favourite", "for massage and hair"]),
    b("shield", ["কোনো ভেজাল", "মেশানো নেই"], ["Nothing mixed in", "only mustard seed"]),
  ],
  gur: [
    b("leaf", ["চিনি মেশানো", "নেই"], ["No added sugar", "just boiled-down sap"]),
    b("vitamin", ["আয়রন ও পটাশিয়াম", "সহ নানা খনিজ আছে"], ["Iron and potassium", "with other minerals"]),
    b("energy", ["দ্রুত শক্তি", "জোগায়"], ["Quick energy", "when you need it"]),
    b("sprout", ["অপরিশোধিত", "সাদা চিনির মতো প্রক্রিয়াজাত নয়"], ["Unrefined", "unlike white sugar"]),
    b("taste", ["পিঠা-পায়েসে", "শীতের আসল স্বাদ"], ["The taste of winter", "in pitha and payesh"]),
    b("sun", ["শীতের ভোরের", "তাজা রসে তৈরি"], ["Fresh winter sap", "collected at dawn"]),
  ],
  eggs: [
    b("muscle", ["পূর্ণাঙ্গ প্রোটিন", "পেশি গঠনে সাহায্য করে"], ["Complete protein", "helps build muscle"]),
    b("brain", ["মস্তিষ্কের জন্য", "কোলিন জোগায়"], ["Choline", "for the brain"]),
    b("eye", ["চোখের জন্য", "লুটেইন ও জিয়াজ্যানথিন"], ["Lutein and zeaxanthin", "for the eyes"]),
    b("bone", ["ভিটামিন D", "হাড়ের জন্য দরকারি"], ["Vitamin D", "which bones need"]),
    b("vitamin", ["ভিটামিন B12", "আর সেলেনিয়াম আছে"], ["Vitamin B12", "and selenium"]),
    b("clock", ["অনেকক্ষণ", "পেট ভরা রাখে"], ["Keeps you full", "for longer"]),
    b("sprout", ["বাড়ন্ত শিশুর", "পুষ্টিতে সহায়ক"], ["Good for children", "as they grow"]),
    b("egg", ["গাঢ় কুসুম", "প্রতিদিন সংগ্রহ করা"], ["Deep yolks", "collected daily"]),
  ],
};

/** A category's starter list; empty for a category without one. */
export const starterBenefits = (categoryId: string): Benefit[] => STARTER[categoryId] ?? [];

/** The product's own list once saved, else its category's starter one. */
export const benefitsOf = (product: Product): Benefit[] => product.benefits ?? starterBenefits(categoryOf(product)?.id ?? "");

/**
 * The section's own photos, uploaded on its card: never the product's, which are shot for the gallery, not this. The
 * second bend reuses the first when there's only one; with none, each bend shows a plain tile in the product's colour.
 */
export const benefitPhotosOf = (product: Product): string[] => (product.benefitPhotos ?? []).slice(0, 2);

/**
 * The list split into the path's bends: up to four on one, more on two (the first takes the odd one). Each item
 * carries how far out it sits on its bend, 0 at the ends to 1 in the middle, so the badges trace a curve.
 */
export function bends(list: Benefit[]): { benefit: Benefit; out: number }[][] {
  const split = list.length > 4 ? [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))] : [list];
  return split
    .filter((part) => part.length)
    .map((part) => {
      const sine = part.map((_, i) => Math.sin((Math.PI * (i + 0.5)) / part.length));
      const low = Math.min(...sine);
      const span = Math.max(...sine) - low;
      return part.map((benefit, i) => ({ benefit, out: span > 0.01 ? (sine[i]! - low) / span : 0 }));
    });
}
