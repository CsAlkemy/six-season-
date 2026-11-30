"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { type District, districtGroups, districtName, searchDistricts } from "@/lib/districts";
import type { Lang } from "@/lib/types";

import { CheckIcon, ChevronDownIcon } from "./icons";

export interface DistrictPickerLabels {
  /** The box's placeholder: "Search or pick your district". */
  search: string;
  /** Nothing matches what's typed. */
  empty: string;
  /** The two groups before anything's typed. */
  dhaka: string;
  others: string;
}

/**
 * The District field: one text box that searches as you type (either script, and common spellings), over a short list
 * that opens under it. Before anything's typed the list shows Dhaka's city and upazilas, then every other district A to
 * Z. Arrow keys move, Enter picks, Esc closes; leaving the box keeps what was picked.
 */
export function DistrictPicker({ id, value, onChange, onBlur, inputRef, lang, labels, invalid, describedBy }: {
  id: string;
  value: string;
  onChange: (district: string) => void;
  onBlur?: () => void;
  /** For a form library to focus the field when it's missing. */
  inputRef?: React.Ref<HTMLInputElement>;
  lang: Lang;
  labels: DistrictPickerLabels;
  invalid?: boolean;
  describedBy?: string;
}) {
  const listId = useId();
  const self = useRef<HTMLInputElement | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const groups = useMemo(() => districtGroups(lang), [lang]);
  const found = useMemo(() => (query.trim() ? searchDistricts(query, lang) : null), [query, lang]);
  const sections = found
    ? [{ label: "", items: found }]
    : [{ label: labels.dhaka, items: groups.dhaka }, { label: labels.others, items: groups.others }];
  const flat = sections.flatMap((s) => s.items);

  const show = () => {
    setQuery("");
    setActive(Math.max(0, [...groups.dhaka, ...groups.others].findIndex((d) => d.id === value)));
    setOpen(true);
    // On a phone the keyboard takes half the screen: bring the box up so the list fits under it.
    if (matchMedia("(max-width: 639px)").matches) setTimeout(() => self.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
  };
  const hide = () => {
    setOpen(false);
    setQuery("");
  };
  const choose = (district: District) => {
    onChange(district.id);
    hide();
  };

  // Keep the highlighted row in view as the arrow keys move it.
  useEffect(() => {
    if (open) list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (flat.length ? (i + step + flat.length) % flat.length : 0));
    } else if (e.key === "Enter" && open) {
      // Picks the row instead of sending the form.
      e.preventDefault();
      if (flat[active]) choose(flat[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      hide();
    }
  };

  const current = districtName(value, lang);
  return (
    <div className="relative">
      <input
        ref={(el) => {
          self.current = el;
          if (typeof inputRef === "function") inputRef(el);
          else if (inputRef) inputRef.current = el;
        }}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && flat[active] ? `${listId}-${flat[active].id}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        spellCheck={false}
        value={open ? query : current}
        placeholder={open && current ? current : labels.search}
        onFocus={show}
        onClick={() => !open && show()}
        onChange={(e) => {
          // Typing again after a pick (the box still focused, showing "Sylhet") starts a new search, not "Sylhetসাভ".
          const typed = e.target.value;
          setQuery(!open && current && typed.startsWith(current) ? typed.slice(current.length) : typed);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          hide();
          onBlur?.();
        }}
        className="field scroll-mt-32 pr-10"
      />
      <ChevronDownIcon className={`pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-fg-secondary transition-transform ${open ? "rotate-180" : ""}`} />
      {open && (
        <ul id={listId} ref={list} role="listbox" aria-label={labels.search} className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-border bg-surface p-1 shadow-lg">
          {sections.map(
            (section) =>
              section.items.length > 0 && (
                <li key={section.label || "found"} role="presentation">
                  {section.label && <p className="px-3 pt-2 pb-1 text-caption font-semibold text-fg-tertiary">{section.label}</p>}
                  <ul role="group" aria-label={section.label || undefined}>
                    {section.items.map((d) => {
                      const i = flat.indexOf(d);
                      return (
                        <li
                          key={d.id}
                          id={`${listId}-${d.id}`}
                          role="option"
                          aria-selected={d.id === value}
                          data-index={i}
                          // Keeps the box focused, so picking doesn't count as leaving it.
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseMove={() => i !== active && setActive(i)}
                          onClick={() => choose(d)}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2.5 text-body-md ${i === active ? "bg-brand-soft" : ""}`}
                        >
                          {/* Matches show the full name, so Dhaka's Nawabganj and Chapai Nawabganj can be told apart. */}
                          <span>{found ? districtName(d.id, lang) : d.name[lang]}</span>
                          {d.id === value && <CheckIcon className="size-4 shrink-0 text-fg-brand" />}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ),
          )}
          {flat.length === 0 && <li role="presentation" className="px-3 py-3 text-body-sm text-fg-tertiary">{labels.empty}</li>}
        </ul>
      )}
    </div>
  );
}
