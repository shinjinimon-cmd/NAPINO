"use client";

import { useEffect, useRef, useState } from "react";
import type { Box } from "@/lib/schema";

type Props = {
  image: string;
  boxes: Box[];
  /** Field being checked right now (hovered / just copied): drawn red and scrolled into view. */
  active?: string;
  copied?: string[];
  labels?: Record<string, string>;
  onPick?: (field: string) => void;
  className?: string;
};

/**
 * The scanned photo with every extracted value boxed, like highlighter marks on the paper,
 * so staff can check each value against the original. Boxes come from the AI (0–1000 coords).
 */
export function PhotoMarks({ image, boxes, active, copied = [], labels = {}, onPick, className = "" }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [show, setShow] = useState(true);
  const valid = boxes.filter((b) => b.x1 > b.x0 && b.y1 > b.y0);

  // Bring the active field into view inside the photo panel (not the whole page).
  useEffect(() => {
    if (!active || !scroller.current) return;
    const el = scroller.current.querySelector<HTMLElement>(`[data-field="${CSS.escape(active)}"]`);
    if (!el) return;
    const s = scroller.current, r = el.getBoundingClientRect(), sr = s.getBoundingClientRect();
    s.scrollTo({
      top: s.scrollTop + r.top - sr.top - sr.height / 2 + r.height / 2,
      left: s.scrollLeft + r.left - sr.left - sr.width / 2 + r.width / 2,
      behavior: "smooth",
    });
  }, [active, zoom]);

  return (
    <div className={`flex min-h-0 flex-col overflow-hidden rounded-2xl bg-[#1b1b1b] ring-1 ring-black/10 ${className}`}>
      <div className="flex items-center gap-2 px-3 py-2 text-[12px] font-semibold text-white/70">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand" /> To check</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#22c55e]" /> Copied</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#ef4444]" /> Now</span>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setShow((v) => !v)} className="rounded-full bg-white/10 px-2.5 py-1 hover:bg-white/20">
            {show ? "Hide marks" : "Show marks"}
          </button>
          {[1, 1.6, 2.4].map((z) => (
            <button
              key={z}
              onClick={() => setZoom(z)}
              className={`rounded-full px-2.5 py-1 ${zoom === z ? "bg-white text-ink" : "bg-white/10 hover:bg-white/20"}`}
            >
              {z === 1 ? "Fit" : `${z}×`}
            </button>
          ))}
        </div>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-auto">
        <div className="relative" style={{ width: `${zoom * 100}%` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="Scanned document" className="block w-full select-none" draggable={false} />
          {show &&
            valid.map((b, i) => {
              const isActive = b.field === active;
              const isCopied = copied.includes(b.field);
              return (
                <button
                  key={`${b.field}-${i}`}
                  data-field={b.field}
                  onClick={() => onPick?.(b.field)}
                  title={labels[b.field] ?? b.field}
                  className={`absolute rounded-[3px] transition-all ${
                    isActive
                      ? "z-10 border-[3px] border-[#ef4444] bg-[#ef4444]/10 shadow-[0_0_0_4px_rgba(239,68,68,0.35),0_0_24px_rgba(239,68,68,0.6)]"
                      : isCopied
                        ? "border-2 border-[#22c55e] bg-[#22c55e]/15"
                        : "border-2 border-brand bg-brand/25 mix-blend-multiply"
                  }`}
                  style={{
                    left: `${b.x0 / 10 - 0.4}%`,
                    top: `${b.y0 / 10 - 0.3}%`,
                    width: `${(b.x1 - b.x0) / 10 + 0.8}%`,
                    height: `${(b.y1 - b.y0) / 10 + 0.6}%`,
                  }}
                >
                  {isActive && (
                    <span className="absolute -top-6 left-0 whitespace-nowrap rounded-md bg-[#ef4444] px-1.5 py-0.5 text-[11px] font-bold text-white shadow">
                      {labels[b.field] ?? b.field}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
