"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Shows something drawn at a fixed width (an A4 invoice is 210 mm, about 794 px) whole on a narrower screen, scaled
 * down to fit, and at its own size where there's room. Printing ignores it: the print copy is a separate sheet.
 */
export function FitWidth({ width, children }: { width: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; height?: number }>({ scale: 1 });
  useLayoutEffect(() => {
    const box = outer.current;
    const sheet = inner.current;
    if (!box || !sheet) return;
    const measure = () => {
      const scale = Math.min(1, box.clientWidth / width);
      setFit({ scale, height: sheet.offsetHeight * scale });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    watch.observe(sheet);
    return () => watch.disconnect();
  }, [width]);
  return (
    <div ref={outer} className="overflow-hidden" style={{ height: fit.height }}>
      <div ref={inner} style={{ width, transform: `scale(${fit.scale})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}
