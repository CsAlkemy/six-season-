"use client";

import { useState } from "react";

import { districtOptions, DISTRICTS, findDistrict } from "@/lib/districts";
import type { DeliveryZone } from "@/lib/types";

import { Checkbox, SearchField } from "./controls";
import { cn, FormField } from "./ui";

const OPTIONS = districtOptions("en");
const BANGLA = new Map(DISTRICTS.map((d) => [d.id, d.name.bn]));

/** "Dhaka city", "Savar, Ashulia +6", or "Every other district", for the zones table. */
export function coverageLabel(zone: Pick<DeliveryZone, "districts">): string {
  const ids = zone.districts ?? [];
  if (!ids.length) return "Every other district";
  const names = ids.slice(0, 2).map((id) => findDistrict(id)?.name.en ?? id);
  return `${names.join(", ")}${ids.length > 2 ? ` +${ids.length - 2}` : ""}`;
}

/**
 * Which districts a zone delivers to. "Every other district" (no list) takes whatever no other zone lists; "Only some"
 * takes the ones ticked. At checkout the customer's district then decides which zones they can pick.
 */
export function ZoneCoverage({ districts, onChange }: { districts: string[]; onChange: (districts: string[]) => void }) {
  const [only, setOnly] = useState(districts.length > 0);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const shown = OPTIONS.filter((o) => !term || o.label.toLowerCase().includes(term) || BANGLA.get(o.id)?.includes(query.trim()));
  const toggle = (id: string, on: boolean) => onChange(on ? [...districts, id] : districts.filter((d) => d !== id));

  return (
    <FormField label="Delivers to" hint="At checkout the customer picks their district, and can only pick the zones that deliver there.">
      <div role="radiogroup" aria-label="Delivers to" className="inline-flex w-fit rounded-full border border-border-strong p-1">
        {[
          { value: false, label: "Every other district" },
          { value: true, label: "Only some districts" },
        ].map((choice) => (
          <button
            key={choice.label}
            type="button"
            role="radio"
            aria-checked={only === choice.value}
            onClick={() => {
              setOnly(choice.value);
              if (!choice.value) onChange([]);
            }}
            className={cn("rounded-full px-4 py-1.5 text-label-md transition-colors", only === choice.value ? "bg-brand text-fg-inverse" : "text-fg-secondary hover:bg-muted")}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {only ? (
        <>
          <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a district" aria-label="Find a district" />
          <div className="grid max-h-60 gap-0.5 overflow-y-auto rounded-md border border-border p-1.5 sm:grid-cols-2">
            {shown.map((o) => (
              <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-body-sm text-fg-primary hover:bg-muted">
                <Checkbox checked={districts.includes(o.id)} onChange={(e) => toggle(o.id, e.target.checked)} />
                <span className="min-w-0">{o.label}</span>
              </label>
            ))}
            {shown.length === 0 && <p className="px-2 py-1.5 text-body-sm text-fg-tertiary">No district matches.</p>}
          </div>
          <p className="text-caption text-fg-secondary">
            {districts.length ? `${districts.length} picked: ${districts.map((id) => findDistrict(id)?.name.en ?? id).join(", ")}.` : "Tick at least one. With none ticked, it delivers to every district the other zones don't list."}
          </p>
        </>
      ) : (
        <p className="text-caption text-fg-secondary">Every district that no other zone lists, e.g. everywhere outside Dhaka city.</p>
      )}
    </FormField>
  );
}
