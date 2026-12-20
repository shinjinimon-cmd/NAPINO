"use client";

import { useEffect, useRef, useState } from "react";
import { RotateIcon } from "@/components/ui";
import { rotateBoxes } from "@/lib/rotate";
import type { Box } from "@/lib/schema";

type Props = {
  image: string;
  boxes: Box[];
  /** Field being checked right now (hovered / just copied): drawn red and scrolled into view. */
  active?: string;
  /** Changes on every copy: with Auto zoom on, the photo zooms in on `active`. */
  zoomSignal?: number;
  /** Show the photo turned clockwise by this many 90° steps. */
  turns?: number;
  /** Adds a Rotate button. */
  onRotate?: () => void;
  copied?: string[];
  labels?: Record<string, string>;
  onPick?: (field: string) => void;
  className?: string;
};

/**
 * The scanned photo with every extracted value boxed, like highlighter marks on the paper,
 * so staff can check each value against the original. Boxes come from the AI (0–1000 coords).
 */
export function PhotoMarks({ image, boxes, active, zoomSignal, turns = 0, onRotate, copied = [], labels = {}, onPick, className = "" }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [show, setShow] = useState(true);
  const [auto, setAuto] = useState(true);
  const [aim, setAim] = useState(0); // bumps to re-centre on the active box even when zoom/active didn't change
  const [size, setSize] = useState({ w: 1, h: 1 });
  const sideways = turns % 2 !== 0;
  const valid = rotateBoxes(boxes, turns).filter((b) => b.x1 > b.x0 && b.y1 > b.y0);
  const activeBox = valid.find((b) => b.field === active);

  useEffect(() => setAuto(localStorage.getItem("photo-autozoom") !== "off"), []);
  const toggleAuto = () => {
    const next = !auto;
    setAuto(next);
    localStorage.setItem("photo-autozoom", next ? "on" : "off");
  };

  // Zoom so the value fills about a quarter of the panel width: small text gets more zoom.
  // ponytail: width-only heuristic, capped 2×–4×
  const zoomIn = () => {
    if (!activeBox) return;
    setZoom(Math.min(4, Math.max(2, Math.round((250 / (activeBox.x1 - activeBox.x0)) * 10) / 10)));
    setShow(true);
    setAim((n) => n + 1);
  };

  // Every copy: zoom in on what was just copied (if Auto zoom is on).
  useEffect(() => {
    if (zoomSignal && auto) zoomIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomSignal]);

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
  }, [active, zoom, aim, turns]);

  return (
    <div className={`flex min-h-0 flex-col overflow-hidden rounded-2xl bg-[#1b1b1b] ring-1 ring-black/10 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2 text-[12px] font-semibold text-white/70">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand" /> To check</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#22c55e]" /> Copied</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#ef4444]" /> Now</span>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1 whitespace-nowrap">
          <button
            onClick={toggleAuto}
            title="When a value is copied, zoom the photo onto it"
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${auto ? "bg-[#22c55e] text-white" : "bg-white/10 hover:bg-white/20"}`}
          >
            <span className={`relative h-3 w-5 rounded-full ${auto ? "bg-white/40" : "bg-white/25"}`}>
              <span className={`absolute top-0.5 size-2 rounded-full bg-white transition-all ${auto ? "left-2.5" : "left-0.5"}`} />
            </span>
            Auto zoom
          </button>
          {activeBox && (
            <button onClick={zoomIn} title="Zoom in on the red box" className="rounded-full bg-[#ef4444] px-2.5 py-1 text-white hover:bg-[#dc2626]">
              🔍 Zoom here
            </button>
          )}
          {onRotate && (
            <button onClick={onRotate} title="Turn the photo to the right" className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 hover:bg-white/20">
              <RotateIcon width={13} height={13} strokeWidth={2.5} /> Rotate
            </button>
          )}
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
          {![1, 1.6, 2.4].includes(zoom) && <span className="rounded-full bg-white px-2.5 py-1 text-ink">{zoom}×</span>}
        </div>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-auto">
        <div className="relative overflow-hidden" style={{ width: `${zoom * 100}%`, aspectRatio: sideways ? `${size.h} / ${size.w}` : undefined }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt="Scanned document"
            draggable={false}
            ref={(el) => { if (el?.naturalWidth && (el.naturalWidth !== size.w || el.naturalHeight !== size.h)) setSize({ w: el.naturalWidth, h: el.naturalHeight }); }}
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            className={`block max-w-none select-none ${sideways ? "absolute left-1/2 top-1/2" : "w-full"}`}
            style={sideways
              ? { width: `${(size.w / size.h) * 100}%`, transform: `translate(-50%, -50%) rotate(${turns * 90}deg)` }
              : { transform: turns ? `rotate(${turns * 90}deg)` : undefined }}
          />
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
