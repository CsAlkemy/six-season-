"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { deleteProduct, saveProduct, type ProductDraft, type SizeDraft, type TypeDraft } from "@/app/admin/actions";
import { BENEFIT_ICON_LABEL, BenefitIcon } from "@/components/benefit-icon";
import { benefitsOf, starterBenefits } from "@/lib/benefits";
import { CATEGORIES, categoryOf } from "@/lib/categories";
import { DEFAULT_MARKUP, MAX_MARKUP, priceSize, profitTone, type ProductCosts } from "@/lib/costing";
import { SEASON_NAME } from "@/lib/season";
import { DEFAULT_LOW_STOCK } from "@/lib/stock";
import { type Benefit, BENEFIT_ICONS, type BenefitIcon as BenefitIconName, LANGS, type Lang, MAX_BENEFIT_PHOTOS, MAX_BENEFITS, MAX_PHOTOS, MAX_SIZES, MAX_TYPES, SEASONS, type Product, type Text } from "@/lib/types";
import { groupsOf } from "@/lib/variants";

import { Modal, SwitchRow, toast } from "./controls";
import { uploadPhoto } from "./image-upload";
import { RichTextEditor } from "./rich-text-editor";
import { Button, Callout, cn, ContentCard, FormField, Icon, PageBody, PageHeader, Spinner, StatusPill, Table, Td, Th } from "./ui";

type Size = SizeDraft;
const blank = (): Size => ({ id: "", label: { bn: "", en: "" }, price: 0, compareAt: null, stock: 0, buy: 0, pack: 0, marketing: 0 });
const blankText = (): Text => ({ bn: "", en: "" });
const LANG_NAME: Record<Lang, string> = { bn: "বাংলা", en: "English" };

function draftOf(product: Product | null, stored: ProductCosts | null): ProductDraft {
  const costs = { markup: stored?.markup ?? DEFAULT_MARKUP };
  if (!product) return { id: "", slug: "", name: blankText(), tagline: blankText(), description: blankText(), images: [], tone: "soil", seasons: [], category: "", details: blankText(), benefits: [], benefitPhotos: [], seo: { title: blankText(), description: blankText() }, active: false, lowStockAt: DEFAULT_LOW_STOCK, types: [{ name: blankText(), sizes: [blank()] }], costs };
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline ?? blankText(),
    description: product.description,
    images: product.images?.length ? product.images : product.image ? [product.image] : [],
    tone: product.tone,
    seasons: product.seasons ?? [],
    // The starter products are in their category before anyone saves them; saving writes it down.
    category: product.category ?? categoryOf(product)?.id ?? "",
    details: product.details ?? blankText(),
    // Until saved, the category's starter list, as the store shows it; saving writes it down.
    benefits: benefitsOf(product),
    benefitPhotos: product.benefitPhotos ?? [],
    seo: product.seo ?? { title: blankText(), description: blankText() },
    active: product.active,
    lowStockAt: product.lowStockAt ?? DEFAULT_LOW_STOCK,
    // Sizes saved before stock counts start at 10 when they were in stock, for the admin to correct.
    types: groupsOf(product).map((g) => ({
      name: g.type ?? blankText(),
      sizes: g.variants.map((v) => {
        const c = stored?.sizes[v.id];
        return { id: v.id, label: v.label, price: v.price, compareAt: v.compareAt, stock: v.stock ?? (v.inStock ? 10 : 0), buy: c?.buy ?? 0, pack: c?.pack ?? 0, marketing: c?.marketing ?? 0 };
      }),
    })),
    costs,
  };
}

/** "৳1,235.50", "−৳35": costs can have paisa (then shown to two places), and a loss reads as one. */
const money = (amount: number) => {
  const whole = Math.round(Math.abs(amount) * 100) % 100 === 0;
  return `${amount < 0 ? "−" : ""}৳${Math.abs(amount).toLocaleString("en-IN", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })}`;
};
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** A compact input for a table cell. */
const cellField = "h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-body-sm text-fg-primary outline-none transition-colors placeholder:text-fg-tertiary focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand-soft aria-invalid:border-fg-error";

/** Motherhood's two columns: basic information, photos and sizes on the left; status, season, inventory and search beside them. */
export function ProductForm({ product, costs }: { product: Product | null; costs: ProductCosts | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(() => draftOf(product, costs));
  const [draft, setDraft] = useState(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [detailsLang, setDetailsLang] = useState<Lang>("bn");
  const fileInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ProductDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setSeo = (key: "title" | "description", lang: Lang, value: string) => set({ seo: { ...draft.seo, [key]: { ...draft.seo[key], [lang]: value } } });
  // Types, each with its sizes. With only one, the product has no types: its sizes stand alone, as before types.
  const typed = draft.types.length > 1;
  const sizeCount = draft.types.reduce((n, t) => n + t.sizes.length, 0);
  const setTypes = (types: TypeDraft[]) => set({ types });
  const setType = (t: number, patch: Partial<TypeDraft>) => setTypes(draft.types.map((x, j) => (j === t ? { ...x, ...patch } : x)));
  const setSize = (t: number, i: number, patch: Partial<Size>) => setType(t, { sizes: draft.types[t]!.sizes.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const addSize = (t: number) => setType(t, { sizes: [...draft.types[t]!.sizes, blank()] });
  const addType = () => setTypes([...draft.types, { name: blankText(), sizes: [blank()] }]);
  // Down to one, the last one's name goes too, so its sizes stand alone again.
  const removeType = (t: number) => {
    const rest = draft.types.filter((_, j) => j !== t);
    setTypes(rest.length === 1 ? [{ ...rest[0]!, name: blankText() }] : rest);
  };
  const sizeName = (t: TypeDraft, s: Size, i: number) => [typed && (t.name.en || t.name.bn || "New type"), s.label.en || s.label.bn || `Size ${i + 1}`].filter(Boolean).join(" · ");
  const costed = draft.types.some((t) => t.sizes.some((s) => s.buy > 0));
  const [costsOpen, setCostsOpen] = useState(false);
  const setText = (key: "name" | "description", lang: keyof Text, value: string) => set({ [key]: { ...draft[key], [lang]: value } });
  const setCosts = (patch: Partial<ProductDraft["costs"]>) => set({ costs: { ...draft.costs, ...patch } });
  const benefits = draft.benefits ?? [];
  const benefitPhotos = draft.benefitPhotos ?? [];
  const setBenefits = (list: Benefit[]) => set({ benefits: list });
  const setBenefit = (i: number, patch: Partial<Benefit>) => setBenefits(benefits.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  // One benefit shows at a time, like a carousel; the badges above it pick which. Kept in range as the list changes.
  const [benefitAt, setBenefitAt] = useState(0);
  const at = Math.min(benefitAt, Math.max(benefits.length - 1, 0));
  const moveBenefit = (i: number, by: -1 | 1) => {
    const list = [...benefits];
    [list[i], list[i + by]] = [list[i + by]!, list[i]!];
    setBenefits(list);
    setBenefitAt(i + by);
  };
  const addBenefit = () => {
    setBenefits([...benefits, { icon: "leaf", title: blankText(), text: blankText() }]);
    setBenefitAt(benefits.length);
  };
  const suggested = starterBenefits(draft.category);
  const [uploadingBenefit, setUploadingBenefit] = useState(false);
  const benefitInput = useRef<HTMLInputElement>(null);
  const addBenefitPhoto = async (file: File) => {
    setUploadingBenefit(true);
    const r = await uploadPhoto(file, "products");
    setUploadingBenefit(false);
    if ("error" in r) return toast.error(r.error);
    setDraft((d) => ({ ...d, benefitPhotos: [...(d.benefitPhotos ?? []), r.url].slice(0, MAX_BENEFIT_PHOTOS) }));
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const room = MAX_PHOTOS - draft.images.length - uploading;
  const addPhotos = async (files: File[]) => {
    const picked = files.slice(0, Math.max(room, 0));
    if (files.length > picked.length) toast.info(`Only ${MAX_PHOTOS} photos fit; the rest were skipped`);
    setUploading(picked.length);
    const results = await Promise.all(picked.map((file) => uploadPhoto(file, "products")));
    setUploading(0);
    const urls = results.flatMap((r) => ("url" in r ? [r.url] : []));
    results.forEach((r) => "error" in r && toast.error(r.error));
    if (urls.length) setDraft((d) => ({ ...d, images: [...d.images, ...urls].slice(0, MAX_PHOTOS) }));
  };

  const onSave = () =>
    start(async () => {
      const r = await saveProduct(draft);
      if (!r.ok) return toast.error(r.error);
      toast.success(product ? "Saved. The store updates within a minute." : "Product added");
      if (!product) return router.replace(`/admin/products/${r.id}`);
      setSaved(draft);
      router.refresh();
    });

  const onDelete = () =>
    start(async () => {
      const r = await deleteProduct(draft.id);
      if (r.ok) {
        toast.success(`${draft.name.en} deleted`);
        router.replace("/admin/products");
      } else toast.error(r.error);
    });

  const slug = draft.slug || draft.name.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  return (
    <PageBody>
      <PageHeader
        crumbs={[{ label: "Products", href: "/admin/products" }, { label: product ? product.name.en : "New product" }]}
        title={product ? product.name.en : "New product"}
        actions={
          <>
            <Button variant="outline" disabled={!dirty || pending} onClick={() => setDraft(saved)}>Discard</Button>
            <Button loading={pending} disabled={uploading > 0 || uploadingBenefit || (!dirty && Boolean(product))} onClick={onSave}>{product ? "Save changes" : "Save product"}</Button>
          </>
        }
      />
      {dirty && product && <Callout>You have unsaved changes.</Callout>}

      <div className="flex items-start gap-4 max-lg:flex-col">
        <div className="flex min-w-0 flex-1 flex-col gap-4 max-lg:w-full">
          <ContentCard title="Basic information">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Name · বাংলা" htmlFor="name-bn"><input id="name-bn" value={draft.name.bn} onChange={(e) => setText("name", "bn", e.target.value)} className="field" /></FormField>
              <FormField label="Name · English" htmlFor="name-en"><input id="name-en" value={draft.name.en} onChange={(e) => setText("name", "en", e.target.value)} className="field" /></FormField>
              <FormField label="Description · বাংলা" htmlFor="desc-bn"><textarea id="desc-bn" rows={5} value={draft.description.bn} onChange={(e) => setText("description", "bn", e.target.value)} className="field" /></FormField>
              <FormField label="Description · English" htmlFor="desc-en"><textarea id="desc-en" rows={5} value={draft.description.en} onChange={(e) => setText("description", "en", e.target.value)} className="field" /></FormField>
            </div>
          </ContentCard>

          <ContentCard
            title="More about this product"
            action={
              <div role="tablist" aria-label="Language" className="flex rounded-full bg-muted p-1">
                {LANGS.map((l) => (
                  <button key={l} type="button" role="tab" aria-selected={detailsLang === l} onClick={() => setDetailsLang(l)} className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-label-md transition-colors focus-visible:outline-2 focus-visible:outline-brand", detailsLang === l ? "bg-surface text-fg-primary shadow-card" : "text-fg-secondary hover:text-fg-primary")}>
                    {LANG_NAME[l]}
                    {draft.details[l] && <span aria-label="written" className="size-1.5 rounded-full bg-brand" />}
                  </button>
                ))}
              </div>
            }
          >
            <p className="text-caption text-fg-secondary">Shown under the buy box. Useful things people ask before buying: where it comes from, how to use it, how to keep it. Use headings; each question or topic can be one. Photos go in the gallery below.</p>
            {/* Both stay mounted so each keeps its own undo history; the other language waits hidden. */}
            {LANGS.map((l) => (
              <div key={l} hidden={l !== detailsLang}>
                <RichTextEditor
                  photos={false}
                  value={draft.details[l]}
                  onChange={(html) => set({ details: { ...draft.details, [l]: html } })}
                  label={`More about this product in ${l === "bn" ? "Bangla" : "English"}`}
                  placeholder={l === "bn" ? "যেমন: কোথা থেকে আসে, কীভাবে ব্যবহার করবেন, কীভাবে রাখবেন…" : "e.g. where it comes from, how to use it, how to keep it…"}
                />
              </div>
            ))}
          </ContentCard>

          <ContentCard
            title="Benefits"
            subtitle="Round badges on a dotted path beside the photo, on the product page."
            action={<Button variant="secondary" disabled={benefits.length >= MAX_BENEFITS} onClick={addBenefit}>+ Add benefit</Button>}
          >
            <p className="text-caption text-fg-secondary">
              Up to {MAX_BENEFITS}; more than 4 make a second bend with the second photo. The first line is bold and the second lighter, as in &ldquo;Complete protein / helps build muscle&rdquo;. Keep to what you can stand behind: what&apos;s in it, how it cooks, how it&apos;s made. No cure or prevention claims.
            </p>
            {benefits.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted p-4 text-caption text-fg-secondary">
                None, so the section is hidden.
                {suggested.length > 0 && <Button variant="outline" size="sm" onClick={() => { setBenefits(suggested); setBenefitAt(0); }}>Use the suggested {suggested.length}</Button>}
              </div>
            )}
            {benefits.length > 0 && (() => {
              const b = benefits[at]!;
              const n = at + 1;
              const line = (key: "title" | "text", lang: Lang) => (
                <FormField label={`${key === "title" ? "First line" : "Second line"} · ${LANG_NAME[lang]}`} htmlFor={`benefit-${key}-${lang}`}>
                  <input
                    id={`benefit-${key}-${lang}`}
                    lang={lang}
                    maxLength={key === "title" ? 40 : 60}
                    value={b[key][lang]}
                    placeholder={{ title: { bn: "পূর্ণাঙ্গ প্রোটিন", en: "Complete protein" }, text: { bn: "পেশি গঠনে সাহায্য করে", en: "helps build muscle" } }[key][lang]}
                    onChange={(e) => setBenefit(at, { [key]: { ...b[key], [lang]: e.target.value } })}
                    className={cellField}
                  />
                </FormField>
              );
              return (
                <div className="flex flex-col gap-3">
                  {/* Every benefit as its badge, in order: the one being edited is ringed, and a red dot marks one still missing its first line. */}
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" aria-label="Previous benefit" disabled={at === 0} onClick={() => setBenefitAt(at - 1)}><Icon name="chevronLeft" /></Button>
                    <div role="tablist" aria-label="Benefits" className="flex min-w-0 flex-1 flex-wrap justify-center gap-2.5 py-1">
                      {benefits.map((x, i) => {
                        const unfinished = !x.title.bn || !x.title.en;
                        return (
                          <button
                            key={i}
                            type="button"
                            role="tab"
                            aria-selected={i === at}
                            aria-label={`Benefit ${i + 1}: ${x.title.en || x.title.bn || "not written yet"}${unfinished ? ", first line missing" : ""}`}
                            title={x.title.en || x.title.bn || `Benefit ${i + 1}`}
                            onClick={() => setBenefitAt(i)}
                            className={cn("relative grid size-10 shrink-0 place-items-center rounded-full bg-butter-100 text-fg-primary transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", i === at ? "ring-2 ring-brand ring-offset-2 ring-offset-surface" : "opacity-55 hover:opacity-100")}
                          >
                            <BenefitIcon name={x.icon} className="size-5" />
                            {unfinished && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface bg-fg-error" />}
                          </button>
                        );
                      })}
                    </div>
                    <Button variant="ghost" size="icon" aria-label="Next benefit" disabled={at === benefits.length - 1} onClick={() => setBenefitAt(at + 1)}><Icon name="chevronRight" /></Button>
                  </div>

                  <div role="tabpanel" aria-label={`Benefit ${n} of ${benefits.length}`} className="flex flex-col gap-4 rounded-md border border-border p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-butter-100 text-fg-primary">
                        <BenefitIcon name={b.icon} className="size-6" />
                      </span>
                      <select aria-label={`Drawing for benefit ${n}`} value={b.icon} onChange={(e) => setBenefit(at, { icon: e.target.value as BenefitIconName })} className={cn(cellField, "w-auto min-w-0 max-w-56 flex-1")}>
                        {BENEFIT_ICONS.map((name) => <option key={name} value={name}>{BENEFIT_ICON_LABEL[name]}</option>)}
                      </select>
                      <span className="shrink-0 text-caption text-fg-tertiary tabular-nums">{n} of {benefits.length}</span>
                      <div className="ms-auto flex shrink-0 gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Move benefit ${n} earlier`} disabled={at === 0} onClick={() => moveBenefit(at, -1)}><Icon name="chevronUp" /></Button>
                        <Button variant="ghost" size="icon" aria-label={`Move benefit ${n} later`} disabled={at === benefits.length - 1} onClick={() => moveBenefit(at, 1)}><Icon name="chevronDown" /></Button>
                        <Button variant="ghost" size="icon" aria-label={`Remove benefit ${n}`} className="text-fg-error hover:bg-error-soft" onClick={() => setBenefits(benefits.filter((_, j) => j !== at))}><Icon name="x" /></Button>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {line("title", "bn")}
                      {line("text", "bn")}
                      {line("title", "en")}
                      {line("text", "en")}
                    </div>
                  </div>
                </div>
              );
            })()}
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <div>
                <h3 className="text-label-md text-fg-primary">Photos for this section</h3>
                <p className="text-caption text-fg-secondary">Only these show in the section, never the product photos. The first sits on the first bend and the second on the second (one does both). Best is the product cut out on a clear background (a PNG with no background), so it floats like a jar on a shelf.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                {benefitPhotos.map((url, i) => (
                  <div key={url} className="relative size-28 overflow-hidden rounded-md border border-border bg-[repeating-conic-gradient(var(--color-neutral-100)_0_25%,transparent_0_50%)] bg-size-[16px_16px]">
                    <img src={url} alt={`Benefits photo ${i + 1}`} className="size-full object-contain" />
                    <StatusPill tone="neutral" className="absolute bottom-1.5 left-1.5 px-2 py-0.5">{i === 0 ? "First bend" : "Second bend"}</StatusPill>
                    <button type="button" aria-label={`Remove benefits photo ${i + 1}`} onClick={() => set({ benefitPhotos: benefitPhotos.filter((u) => u !== url) })} className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full border border-border-strong bg-surface hover:bg-muted"><Icon name="x" className="size-3.5" /></button>
                  </div>
                ))}
                {uploadingBenefit && <div className="grid size-28 place-items-center rounded-md bg-muted"><Spinner className="size-5 text-fg-tertiary" /></div>}
                {benefitPhotos.length < MAX_BENEFIT_PHOTOS && !uploadingBenefit && (
                  <button type="button" onClick={() => benefitInput.current?.click()} className="flex size-28 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border-brand bg-brand-subtle text-caption text-fg-brand transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"><Icon name="plus" />Add photo</button>
                )}
              </div>
              {benefits.length > 0 && benefitPhotos.length === 0 && !uploadingBenefit && <p className="text-caption text-fg-accent">No photo yet, so the store shows a plain tile in the placeholder colour where it would go.</p>}
              <input ref={benefitInput} type="file" hidden accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void addBenefitPhoto(file); }} />
            </div>
          </ContentCard>

          <ContentCard title="Photos" action={<span className="text-caption text-fg-secondary">First photo becomes the cover</span>}>
            <div className="flex flex-wrap gap-3">
              {draft.images.map((url, i) => (
                <div key={url} className="group relative size-28 overflow-hidden rounded-md border border-border">
                  <img src={url} alt={`Product photo ${i + 1}`} className="size-full object-cover" />
                  {i === 0 && <StatusPill tone="info" className="absolute top-1.5 left-1.5 px-2 py-0.5">Cover</StatusPill>}
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => set({ images: draft.images.filter((_, j) => j !== i) })} className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full border border-border-strong bg-surface hover:bg-muted"><Icon name="x" className="size-3.5" /></button>
                  {i > 0 && <button type="button" onClick={() => set({ images: [url, ...draft.images.filter((u) => u !== url)] })} className="absolute inset-x-1.5 bottom-1.5 rounded-full border border-border-strong bg-surface py-1 text-caption text-fg-primary hover:bg-muted">Make cover</button>}
                </div>
              ))}
              {Array.from({ length: uploading }, (_, i) => <div key={i} className="grid size-28 place-items-center rounded-md bg-muted"><Spinner className="size-5 text-fg-tertiary" /></div>)}
              {room > 0 && (
                <button type="button" onClick={() => fileInput.current?.click()} className="flex size-28 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border-brand bg-brand-subtle text-caption text-fg-brand transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"><Icon name="plus" />Add photo</button>
              )}
            </div>
            <input ref={fileInput} type="file" multiple hidden accept="image/*" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void addPhotos(files); }} />
            <p className="text-caption text-fg-tertiary">Up to {MAX_PHOTOS} photos, shrunk to WebP before they upload.</p>
          </ContentCard>

          <ContentCard
            title="Sizes & stock"
            subtitle={typed ? "Shoppers pick a type, then one of its sizes." : "Comes in kinds, like ঝোলা, পাটালি and চকলেট গুড়? Add a type for each, with its own sizes."}
            flush
            action={
              <span className="flex shrink-0 flex-wrap justify-end gap-2 pr-6">
                <Button variant={typed ? "secondary" : "outline"} disabled={draft.types.length >= MAX_TYPES || sizeCount >= MAX_SIZES} onClick={addType}>+ Add type</Button>
                {!typed && <Button variant="secondary" disabled={sizeCount >= MAX_SIZES} onClick={() => addSize(0)}>+ Add size</Button>}
              </span>
            }
          >
            {draft.types.map((t, ti) => {
              const typeName = t.name.en || t.name.bn || `type ${ti + 1}`;
              return (
                <section key={ti} aria-label={typed ? typeName : undefined} className={cn(ti > 0 && "mt-5 border-t border-border pt-5")}>
                  {typed && (
                    <div className="flex flex-wrap items-end gap-3 px-6 pb-4">
                      <FormField label={`Type ${ti + 1} · বাংলা`} htmlFor={`type-${ti}-bn`} className="min-w-44 flex-1">
                        <input id={`type-${ti}-bn`} lang="bn" maxLength={40} className={cellField} value={t.name.bn} placeholder="পাটালি গুড়" onChange={(e) => setType(ti, { name: { ...t.name, bn: e.target.value } })} />
                      </FormField>
                      <FormField label={`Type ${ti + 1} · English`} htmlFor={`type-${ti}-en`} className="min-w-44 flex-1">
                        <input id={`type-${ti}-en`} maxLength={40} className={cellField} value={t.name.en} placeholder="Patali" onChange={(e) => setType(ti, { name: { ...t.name, en: e.target.value } })} />
                      </FormField>
                      <Button variant="ghost" className="text-fg-error hover:bg-error-soft" aria-label={`Remove ${typeName} and its sizes`} onClick={() => removeType(ti)}>Remove type</Button>
                    </div>
                  )}
                  <Table bare minWidth="min-w-180" widths={["", "", "w-28", "w-28", "w-24", "w-24"]} head={<><Th>Size · বাংলা</Th><Th>Size · English</Th><Th>Price (৳)</Th><Th>Was (৳)</Th><Th>Stock</Th><Th><span className="sr-only">Remove</span></Th></>}>
                    {t.sizes.map((v, i) => (
                      <tr key={i} className="border-y border-border last:border-b-0">
                        <Td><input aria-label={`Size in Bangla${typed ? `, ${typeName}` : ""}`} className={cellField} value={v.label.bn} placeholder="৫০০ গ্রাম" onChange={(e) => setSize(ti, i, { label: { ...v.label, bn: e.target.value } })} /></Td>
                        <Td><input aria-label={`Size in English${typed ? `, ${typeName}` : ""}`} className={cellField} value={v.label.en} placeholder="500 g" onChange={(e) => setSize(ti, i, { label: { ...v.label, en: e.target.value } })} /></Td>
                        <Td><input aria-label="Price" type="number" min={0} className={cellField} value={v.price || ""} onChange={(e) => setSize(ti, i, { price: Number(e.target.value) })} /></Td>
                        <Td><input aria-label="Was price" type="number" min={0} className={cellField} value={v.compareAt ?? ""} onChange={(e) => setSize(ti, i, { compareAt: e.target.value ? Number(e.target.value) : null })} /></Td>
                        <Td><input aria-label="Stock" type="number" min={0} className={cellField} value={v.stock} onChange={(e) => setSize(ti, i, { stock: Number(e.target.value) })} /></Td>
                        <Td><button type="button" disabled={t.sizes.length === 1} onClick={() => setType(ti, { sizes: t.sizes.filter((_, j) => j !== i) })} className="text-label-md text-fg-error underline-offset-4 hover:underline disabled:opacity-30 disabled:hover:no-underline">Remove</button></Td>
                      </tr>
                    ))}
                  </Table>
                  {typed && (
                    <div className="px-6 pt-3">
                      <Button variant="outline" size="sm" disabled={sizeCount >= MAX_SIZES} onClick={() => addSize(ti)}>+ Add size to {t.name.en || t.name.bn || "this type"}</Button>
                    </div>
                  )}
                </section>
              );
            })}
            <p className="px-6 pt-4 text-caption text-fg-tertiary">Orders take units off and cancelling puts them back. A size at 0 shows as sold out.{typed && " Removing a type removes its sizes too."}</p>
          </ContentCard>

          {/* What each size makes at its price; the costs themselves are typed in the modal below, so this stays short. */}
          <ContentCard
            title="Costs & pricing"
            subtitle="Only you see this: it's kept encrypted, never on the store."
            flush
            action={<span className="shrink-0 pr-6"><Button variant="secondary" onClick={() => setCostsOpen(true)}>{costed ? "Edit costs" : "Add costs"}</Button></span>}
          >
            {costed ? (
              <>
                <Table bare minWidth="min-w-140" widths={["", "w-28", "w-28", "w-40"]} head={<><Th>Size</Th><Th>Cost / unit</Th><Th>Price</Th><Th>Profit</Th></>}>
                  {draft.types.flatMap((t, ti) =>
                    t.sizes.map((v, i) => {
                      const p = priceSize({ cost: v, price: v.price, markup: draft.costs.markup });
                      return (
                        <tr key={`${ti}-${i}`} className="border-y border-border last:border-b-0">
                          <Td className="truncate">{sizeName(t, v, i)}</Td>
                          <Td className="tabular-nums">{p ? money(p.cost) : <span className="text-fg-tertiary">—</span>}</Td>
                          <Td className="tabular-nums">{v.price ? money(v.price) : <span className="text-fg-tertiary">—</span>}</Td>
                          <Td>{p && p.profit !== null && p.markup !== null ? <StatusPill tone={profitTone(p, draft.costs.markup)} className="tabular-nums">{money(p.profit)} · {percent(p.markup)}</StatusPill> : <span className="text-fg-tertiary">—</span>}</Td>
                        </tr>
                      );
                    }),
                  )}
                </Table>
                <p className="px-6 pt-3 text-caption text-fg-tertiary">Profit is what&apos;s left of the price after the cost, and how much that is on top of the cost. Green at or over your {draft.costs.markup}%, amber under it, red at a loss.</p>
              </>
            ) : (
              <p className="px-6 text-body-sm text-fg-secondary">No costs yet. Add what one unit of each size costs to buy, pack and market, and you&apos;ll see its profit here and a price to sell it at.</p>
            )}
          </ContentCard>
        </div>

        <div className="flex w-85 shrink-0 flex-col gap-4 max-lg:w-full">
          <ContentCard title="Status">
            <SwitchRow label="Active" description={draft.active ? "Visible in the store" : "Saved as draft until you turn this on"} checked={draft.active} onCheckedChange={(active) => set({ active })} />
          </ContentCard>

          <ContentCard title="Category">
            <FormField label="Shown on" htmlFor="category" hint="Puts the product on that category's page and links to it from the product page.">
              <select id="category" value={draft.category} onChange={(e) => set({ category: e.target.value })} className="field">
                <option value="">No category</option>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name.en} · {c.name.bn}</option>)}
              </select>
            </FormField>
          </ContentCard>

          <ContentCard title="In season">
            <p className="text-caption text-fg-secondary">Listed first and badged on the store in these seasons.</p>
            <div className="flex flex-wrap gap-2">
              {SEASONS.map((s) => {
                const on = draft.seasons.includes(s);
                return (
                  <button key={s} type="button" aria-pressed={on} onClick={() => set({ seasons: on ? draft.seasons.filter((x) => x !== s) : [...draft.seasons, s] })} className={`rounded-full border px-3.5 py-1.5 text-label-md transition-colors focus-visible:outline-2 focus-visible:outline-brand ${on ? "border-border-brand bg-brand-soft text-fg-brand" : "border-border-strong text-fg-secondary hover:bg-muted"}`}>{SEASON_NAME[s].en}</button>
                );
              })}
            </div>
          </ContentCard>

          <ContentCard title="Inventory">
            <FormField label="Low-stock alert at" htmlFor="low" hint="A size at or under this shows as running low."><input id="low" type="number" min={0} value={draft.lowStockAt} onChange={(e) => set({ lowStockAt: Number(e.target.value) })} className="field" /></FormField>
            <FormField label="Placeholder colour" htmlFor="tone" hint="Shown on the store while a product has no photo.">
              <select id="tone" value={draft.tone} onChange={(e) => set({ tone: e.target.value as ProductDraft["tone"] })} className="field">
                {["butter", "mustard", "soil", "leaf"].map((t) => <option key={t} value={t}>{t[0]!.toUpperCase() + t.slice(1)}</option>)}
              </select>
            </FormField>
          </ContentCard>

          <ContentCard title="Search listing">
            <FormField label="URL" htmlFor="slug"><input id="slug" value={draft.slug} placeholder={slug || "gawa-ghee"} onChange={(e) => set({ slug: e.target.value })} className="field" /></FormField>
            <div className="flex flex-col gap-0.5 rounded-md bg-muted p-3">
              <p className="truncate text-caption text-fg-success">matirtaan.com.bd/p/{slug || "…"}</p>
              <p className="truncate text-label-md text-fg-brand">{draft.seo.title.en || draft.name.en || "Product name"}</p>
              <p className="line-clamp-2 text-caption text-fg-secondary">{draft.seo.description.en || draft.description.en || "The description shows here in search results."}</p>
            </div>
            <FormField label="Title · বাংলা" htmlFor="seo-title-bn" hint="Up to 70 characters. Empty uses the product name."><input id="seo-title-bn" maxLength={70} value={draft.seo.title.bn} placeholder={draft.name.bn} onChange={(e) => setSeo("title", "bn", e.target.value)} className="field" /></FormField>
            <FormField label="Title · English" htmlFor="seo-title-en"><input id="seo-title-en" maxLength={70} value={draft.seo.title.en} placeholder={draft.name.en} onChange={(e) => setSeo("title", "en", e.target.value)} className="field" /></FormField>
            <FormField label="Description · বাংলা" htmlFor="seo-desc-bn" hint="Up to 200 characters; Google shows about 155. Empty uses the start of the product description."><textarea id="seo-desc-bn" rows={3} maxLength={200} value={draft.seo.description.bn} placeholder={draft.description.bn} onChange={(e) => setSeo("description", "bn", e.target.value)} className="field" /></FormField>
            <FormField label="Description · English" htmlFor="seo-desc-en"><textarea id="seo-desc-en" rows={3} maxLength={200} value={draft.seo.description.en} placeholder={draft.description.en} onChange={(e) => setSeo("description", "en", e.target.value)} className="field" /></FormField>
          </ContentCard>

          {product && <Button variant="outline" className="w-full text-fg-error hover:bg-error-soft" onClick={() => setConfirmDelete(true)}>Delete product</Button>}
        </div>
      </div>

      <Modal
        open={costsOpen}
        onOpenChange={setCostsOpen}
        title="Costs & pricing"
        description="For one unit of each size. Its cost is buying + packing + marketing, and your profit goes on top of that."
        footer={<Button onClick={() => setCostsOpen(false)}>Done</Button>}
      >
        <FormField label="Profit on top of cost (%)" htmlFor="markup" hint={`At ${draft.costs.markup || 0}%, a ৳265 cost sells for ${money(priceSize({ cost: { buy: 265, pack: 0, marketing: 0 }, price: 0, markup: draft.costs.markup })!.suggested)}: rounded up to the next ৳10.`}>
          <input id="markup" type="number" min={0} max={MAX_MARKUP} step="any" value={draft.costs.markup} onChange={(e) => setCosts({ markup: Number(e.target.value) })} className="field" />
        </FormField>
        {draft.types.map((t, ti) => (
          <div key={ti} className="flex flex-col gap-3">
            {typed && <h3 className="border-t border-border pt-4 text-label-md text-fg-primary">{t.name.en || t.name.bn || `Type ${ti + 1}`}</h3>}
            {t.sizes.map((v, i) => {
              const name = sizeName(t, v, i);
              const p = priceSize({ cost: v, price: v.price, markup: draft.costs.markup });
              const field = (key: "buy" | "pack" | "marketing", label: string) => (
                <FormField label={label} htmlFor={`cost-${ti}-${i}-${key}`}>
                  <input id={`cost-${ti}-${i}-${key}`} aria-label={`${label}, ${name}`} type="number" min={0} step="any" inputMode="decimal" className={cellField} value={v[key] || ""} placeholder="0" onChange={(e) => setSize(ti, i, { [key]: Number(e.target.value) })} />
                </FormField>
              );
              return (
                <div key={i} className="flex flex-col gap-3 rounded-md border border-border p-4">
                  <p className="flex items-baseline justify-between gap-3 text-label-md text-fg-primary">
                    <span className="truncate">{v.label.en || v.label.bn || `Size ${i + 1}`}</span>
                    <span className="shrink-0 text-caption font-normal text-fg-secondary">Price now {v.price ? money(v.price) : "—"}</span>
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {field("buy", "Buying ৳")}
                    {field("pack", "Packing ৳")}
                    {field("marketing", "Marketing ৳")}
                  </div>
                  {p ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted px-3 py-2.5 text-body-sm">
                      <span className="tabular-nums">
                        Cost {money(p.cost)} + {draft.costs.markup || 0}% = <strong className="font-semibold">{money(p.suggested)}</strong>
                      </span>
                      <span className="flex items-center gap-2">
                        {p.profit !== null && p.markup !== null && <StatusPill tone={profitTone(p, draft.costs.markup)} className="tabular-nums">Now {money(p.profit)} · {percent(p.markup)}</StatusPill>}
                        {p.suggested !== v.price && <Button variant="outline" size="sm" aria-label={`Use ${money(p.suggested)} as the price of ${name}`} onClick={() => setSize(ti, i, { price: p.suggested })}>Use {money(p.suggested)}</Button>}
                      </span>
                    </div>
                  ) : (
                    <p className="text-caption text-fg-tertiary">Add the buying price to see its cost and a price to sell at.</p>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        <p className="text-caption text-fg-tertiary">Use puts that price in the size&apos;s price. Nothing is kept until you save the product.</p>
      </Modal>

      <Modal
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${product?.name.en ?? "product"}?`}
        description="It leaves the store and its photos are removed. This can't be undone."
        footer={<><Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep it</Button><Button loading={pending} onClick={onDelete}>Delete product</Button></>}
      />
    </PageBody>
  );
}
