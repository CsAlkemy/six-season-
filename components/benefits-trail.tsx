"use client";

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
interface Trail {
  width: number;
  height: number;
  /** The dotted lines. */
  dots: string[];
  /** The solid hook the trail starts from, and the pin on its end, on a wide screen. */
  hook: string | null;
  pin: Point | null;
}

/** A smooth line through every point (Catmull-Rom, drawn as Béziers). */
function through(points: Point[]): string {
  const f = (n: number) => Math.round(n * 10) / 10;
  let d = `M${f(points[0]!.x)} ${f(points[0]!.y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    d += ` C${f(p1.x + (p2.x - p0.x) / 6)} ${f(p1.y + (p2.y - p0.y) / 6)} ${f(p2.x - (p3.x - p1.x) / 6)} ${f(p2.y - (p3.y - p1.y) / 6)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return d;
}

/**
 * The dotted path the benefits sit on, measured from where the badges ([data-badge], grouped by [data-bend]) actually
 * landed, so it fits any number of them at any width. On a wide screen one path winds from a pin through both bends
 * and trails off toward the middle; on a phone each bend's badges are joined down the side. It only decorates: the
 * page reads the same before it's drawn.
 */
export function BenefitsTrail() {
  const ref = useRef<SVGSVGElement>(null);
  const [trail, setTrail] = useState<Trail | null>(null);

  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const wide = matchMedia("(min-width: 64rem)");
    const draw = () => {
      const origin = box.getBoundingClientRect();
      const bends = [...box.querySelectorAll("[data-bend]")]
        .map((bend) =>
          [...bend.querySelectorAll("[data-badge]")].map((badge) => {
            const r = badge.getBoundingClientRect();
            return { x: r.left - origin.left + r.width / 2, y: r.top - origin.top + r.height / 2, r: r.width / 2 };
          }),
        )
        .filter((badges) => badges.length);
      if (!bends.length) return setTrail(null);
      const size = { width: origin.width, height: origin.height };

      if (!wide.matches) {
        // Down the side: a short lead into each bend's first badge, then badge to badge.
        const dots = bends.map((badges) => through([{ x: badges[0]!.x, y: badges[0]!.y - badges[0]!.r * 1.7 }, ...badges]));
        return setTrail({ ...size, dots, hook: null, pin: null });
      }

      // The pin sits above the first badge, toward the middle; the trail leaves the last badge toward the middle too.
      const all = bends.flat();
      const first = all[0]!;
      const last = all.at(-1)!;
      const r = first.r;
      const inward = (p: Point) => (p.x > origin.width / 2 ? -1 : 1);
      const a = inward(first);
      const pin = { x: first.x + a * 3.2 * r, y: first.y - 2.4 * r };
      const hookEnd = { x: pin.x - a * 0.5 * r, y: pin.y + 1.3 * r };
      const hook = `M${pin.x} ${pin.y}V${pin.y + 0.8 * r}Q${pin.x} ${hookEnd.y} ${hookEnd.x} ${hookEnd.y}`;
      const z = inward(last);
      const points = [hookEnd, { x: first.x + a * 1.4 * r, y: first.y - 0.95 * r }, ...all, { x: last.x + z * 1.5 * r, y: last.y + 0.95 * r }, { x: last.x + z * 3.4 * r, y: last.y + 1.3 * r }];
      setTrail({ ...size, dots: [through(points)], hook, pin });
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(box);
    wide.addEventListener("change", draw);
    // Bangla and Latin fonts arriving can move the lines, and with them the badges.
    void document.fonts?.ready.then(draw);
    return () => {
      observer.disconnect();
      wide.removeEventListener("change", draw);
    };
  }, []);

  return (
    <svg
      ref={ref}
      aria-hidden
      width={trail?.width ?? 0}
      height={trail?.height ?? 0}
      className={`pointer-events-none absolute top-0 left-0 overflow-visible text-fg-primary transition-opacity duration-700 motion-reduce:transition-none ${trail ? "opacity-100" : "opacity-0"}`}
    >
      {trail?.dots.map((d, i) => <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeDasharray="0 10" />)}
      {trail?.hook && <path d={trail.hook} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" />}
      {trail?.pin && <circle cx={trail.pin.x} cy={trail.pin.y} r={8} fill="currentColor" />}
    </svg>
  );
}
