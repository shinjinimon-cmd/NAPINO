"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Webcam } from "@/components/Webcam";
import { checkInvoice } from "@/lib/checks";
import { PhotoMarks } from "@/components/PhotoMarks";
import { loadImage, rotateBoxes, rotateJpeg } from "@/lib/rotate";
import { EMPTY_ITEM, GROUPS, ITEM_FIELDS, fieldKeys, type Invoice, type Item } from "@/lib/schema";
import {
  AlertIcon, CameraIcon, CheckIcon, ChevronIcon, Header, ImageIcon, PlusIcon, RotateIcon, Toast, TrashIcon,
  rupees, timeAgo, type ToastMsg,
} from "@/components/ui";

type Stage = "idle" | "turn" | "reading" | "review" | "saving";
type Row = { id: string; created_at: string; data: Invoice; copied: string[]; done: boolean };

const NUMERIC = new Set(["qty", "rate", "amount", "taxable_value", "cgst", "sgst", "igst", "total_tax", "invoice_total"]);

/** Shrink the photo to a JPEG the AI reads well and that uploads fast on 4G. */
async function toJpeg(file: File, max = 2000) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return { img: c.toDataURL("image/jpeg", 0.85), sideways: c.width > c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const STEPS = ["Finding invoice details", "Reading line items", "Checking tax totals", "Almost there"];

export default function ScanPage() {
  const [stage, setStage] = useState<Stage>("idle");
  const [image, setImage] = useState("");
  const [data, setData] = useState<Invoice | null>(null);
  const [toast, setToast] = useState<ToastMsg>(null);
  const [recent, setRecent] = useState<Row[] | null>(null);
  const [step, setStep] = useState(0);
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const turning = useRef(false);
  const [desktop, setDesktop] = useState(false);
  const [webcam, setWebcam] = useState(false);
  // Team setting (Settings page). Last known value is kept on the device so the button doesn't flicker.
  const [phoneWebcam, setPhoneWebcam] = useState(false);
  useEffect(() => {
    setPhoneWebcam(localStorage.getItem("show_webcam_on_phone") !== "false");
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!s) return;
        setPhoneWebcam(s.show_webcam_on_phone);
        localStorage.setItem("show_webcam_on_phone", String(s.show_webcam_on_phone));
      })
      .catch(() => {});
  }, []);
  // Phone = touch only, no mouse/trackpad at all. Everything else (incl. touchscreen laptops) leads with the webcam.
  useEffect(() => {
    setDesktop(!(matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches));
    if (location.hash === "#webcam") {
      setWebcam(true);
      history.replaceState(null, "", "/");
    }
  }, []);
  const openCamera = () => (desktop ? setWebcam(true) : cam.current?.click());
  const clearToast = useCallback(() => setToast(null), []);

  const loadRecent = useCallback(() => {
    fetch("/api/scans")
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: (Row & { deleted_at: string | null })[]) => setRecent(rows.filter((r) => !r.deleted_at).slice(0, 5)))
      .catch(() => setRecent([]));
  }, []);
  useEffect(loadRecent, [loadRecent]);

  useEffect(() => {
    if (stage !== "reading") return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2600);
    return () => clearInterval(t);
  }, [stage]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { img, sideways } = await toJpeg(file);
      if (!sideways) return read(img);
      // Wider than tall: probably clicked sideways. Let them turn it before the AI reads it.
      setImage(img);
      setStage("turn");
      window.scrollTo({ top: 0 });
    } catch (err) {
      setToast({ msg: (err as Error).message, tone: "err" });
    }
  }

  /** again = re-reading the photo on the review screen: if it fails, the current details stay. */
  async function read(img: string, again = false) {
    setWebcam(false);
    try {
      setImage(img);
      setStage("reading");
      window.scrollTo({ top: 0 });
      const r = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: img }),
      });
      const j = await r.json().catch(() => ({ error: "Server error" }));
      if (!r.ok) throw new Error(j.error);
      setData(j);
      setStage("review");
    } catch (err) {
      setStage(again ? "review" : "idle");
      setToast({ msg: (err as Error).message || "Couldn't read the photo", tone: "err" });
    }
  }

  /** Turn the photo (and its highlight boxes) a quarter turn. Free: no AI call. */
  async function rotate(by = 1) {
    if (turning.current) return;
    turning.current = true;
    try {
      setImage(await rotateJpeg(image, by));
      setData((d) => d && { ...d, boxes: rotateBoxes(d.boxes ?? [], by) });
    } catch {
      setToast({ msg: "Couldn't turn the photo", tone: "err" });
    } finally {
      turning.current = false;
    }
  }

  async function save() {
    if (!data) return;
    setStage("saving");
    try {
      const r = await fetch("/api/scans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image, data }),
      });
      const j = await r.json().catch(() => ({ error: "Server error" }));
      if (!r.ok) throw new Error(j.error);
      setToast({ msg: "Saved · ready on Desk", tone: "ok" });
      setData(null);
      setImage("");
      setStage("idle");
      loadRecent();
      window.scrollTo({ top: 0 });
    } catch (err) {
      setStage("review");
      setToast({ msg: (err as Error).message || "Save failed, try again", tone: "err" });
    }
  }

  const setField = (k: keyof Invoice, v: string) => setData((d) => d && { ...d, [k]: v });
  const setItem = (i: number, k: keyof Item, v: string) =>
    setData((d) => d && { ...d, items: d.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) });

  const pickers = (
    <>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      <input ref={gal} type="file" accept="image/*" hidden onChange={onFile} />
    </>
  );

  return (
    <>
      <Header />
      <Toast toast={toast} onDone={clearToast} />
      {pickers}
      {webcam && <Webcam onCapture={(img) => read(img)} onClose={() => setWebcam(false)} />}
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-32 pt-5">
        {stage === "idle" && (
          <div className="animate-up space-y-6">
            <div>
              <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Scan an invoice</h1>
              <p className="mt-1 text-[15px] text-black/55">Snap it here. The fields appear on the office desk, ready to copy.</p>
            </div>

            <button
              onClick={openCamera}
              className="group relative block w-full overflow-hidden rounded-[28px] bg-brand p-6 text-left shadow-[0_10px_30px_-10px_rgba(229,181,44,0.8)] transition active:scale-[0.98]"
            >
              <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/25" />
              <div className="absolute -bottom-16 right-12 size-36 rounded-full bg-white/15" />
              <span className="relative grid size-16 place-items-center rounded-2xl bg-ink text-brand shadow-lg">
                <CameraIcon width={30} height={30} />
              </span>
              <span className="relative mt-8 block text-[22px] font-extrabold tracking-tight">{desktop ? "Use webcam" : "Open camera"}</span>
              <span className="relative mt-0.5 flex items-center gap-1 text-sm font-semibold text-black/60">
                {desktop ? "Hold the invoice up to your computer camera" : "Photo of the full page"} <ChevronIcon width={16} height={16} />
              </span>
            </button>

            <button
              onClick={() => gal.current?.click()}
              className="card flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:scale-[0.99]"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-black/5"><ImageIcon /></span>
              <span className="flex-1">
                <span className="block font-bold">{desktop ? "Upload a photo" : "Choose from gallery"}</span>
                <span className="block text-sm text-black/50">{desktop ? "A photo saved on this computer" : "Use a photo you already took"}</span>
              </span>
              <ChevronIcon className="text-black/30" />
            </button>

            {!desktop && phoneWebcam && (
              <button
                onClick={() => setWebcam(true)}
                className="card flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:scale-[0.99]"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-black/5"><CameraIcon /></span>
                <span className="flex-1">
                  <span className="block font-bold">Use webcam</span>
                  <span className="block text-sm text-black/50">Live camera view inside the app</span>
                </span>
                <ChevronIcon className="text-black/30" />
              </button>
            )}

            <div className="flex gap-2 overflow-x-auto pb-1 text-[13px] font-semibold text-black/60 [scrollbar-width:none]">
              {["☀️ Good light", "📄 Whole page in frame", "🤚 Hold steady", "🚫 No shadow"].map((t) => (
                <span key={t} className="shrink-0 rounded-full bg-white px-3 py-1.5 ring-1 ring-black/5">{t}</span>
              ))}
            </div>

            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-[17px] font-extrabold tracking-tight">Recently saved</h2>
                <Link href="/desk" className="text-sm font-bold text-ok">See all</Link>
              </div>
              {recent === null ? (
                <div className="card h-40 animate-pulse" />
              ) : recent.length === 0 ? (
                <div className="card px-4 py-8 text-center text-sm text-black/45">Nothing yet. Your scans will show up here.</div>
              ) : (
                <div className="card divide-y divide-black/5 overflow-hidden">
                  {recent.map((r) => {
                    const total = fieldKeys(r.data).length;
                    const left = total - r.copied.filter((k) => fieldKeys(r.data).includes(k)).length;
                    return (
                      <Link key={r.id} href={`/desk/${r.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-black/[0.03]">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold">{r.data.supplier_name || "Unknown supplier"}</div>
                          <div className="truncate text-[13px] text-black/50">
                            {r.data.invoice_no || "No invoice no"} · {timeAgo(r.created_at)}
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${r.done || left === 0 ? "bg-ok-soft text-ok" : "bg-brand/30 text-[#8a6500]"}`}>
                          {r.done || left === 0 ? "Done" : "To fill"}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {stage === "turn" && (
          <div className="animate-up space-y-4">
            <div>
              <h1 className="text-[24px] font-extrabold leading-tight tracking-tight">Is the writing upright?</h1>
              <p className="mt-1 text-[15px] text-black/55">This photo looks sideways. Turn it until you can read it normally.</p>
            </div>
            <div className="grid h-[52vh] place-items-center overflow-hidden rounded-[28px] bg-ink p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="Photo to turn" className="max-h-full max-w-full object-contain" style={{ maxHeight: "calc(52vh - 16px)" }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => rotate(-1)} className="card flex items-center justify-center gap-2 py-4 font-bold transition active:scale-[0.98]">
                <RotateIcon className="-scale-x-100" /> Turn left
              </button>
              <button onClick={() => rotate(1)} className="card flex items-center justify-center gap-2 py-4 font-bold transition active:scale-[0.98]">
                <RotateIcon /> Turn right
              </button>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { setStage("idle"); setImage(""); setData(null); }}
                className="rounded-2xl bg-white px-5 py-4 font-bold ring-1 ring-black/10 transition active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                onClick={() => !turning.current && read(image)}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-ok py-4 text-[17px] font-extrabold text-white transition active:scale-[0.98]"
              >
                <CheckIcon strokeWidth={3} /> Read invoice
              </button>
            </div>
          </div>
        )}

        {stage === "reading" && (
          <div className="animate-up space-y-5">
            <div className="relative overflow-hidden rounded-[28px] bg-ink">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="" className="max-h-[62vh] w-full object-contain opacity-70" />
              <div className="absolute inset-x-0 h-1 animate-scan bg-brand shadow-[0_0_24px_6px_rgba(248,203,70,0.7)]" />
              <div className="pointer-events-none absolute inset-3 rounded-[20px] border-2 border-dashed border-white/25" />
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-3">
                <span className="size-5 animate-spin rounded-full border-[3px] border-black/10 border-t-ink" />
                <div className="text-[17px] font-extrabold tracking-tight">Reading invoice…</div>
              </div>
              <ol className="mt-4 space-y-2.5">
                {STEPS.map((s, i) => (
                  <li key={s} className={`flex items-center gap-2.5 text-sm font-semibold transition ${i <= step ? "text-ink" : "text-black/30"}`}>
                    <span className={`grid size-5 place-items-center rounded-full ${i < step ? "bg-ok text-white" : i === step ? "bg-brand" : "bg-black/5"}`}>
                      {i < step && <CheckIcon width={12} height={12} strokeWidth={3.5} />}
                    </span>
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {(stage === "review" || stage === "saving") && data && (
          <Review data={data} image={image} onRotate={() => rotate(1)} onReadAgain={() => read(image, true)} busy={stage === "saving"} setField={setField} setItem={setItem} setData={setData} />
        )}
      </main>

      {(stage === "review" || stage === "saving") && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur-xl">
          <div className="mx-auto flex max-w-xl gap-3">
            <button
              onClick={openCamera}
              disabled={stage === "saving"}
              className="rounded-2xl px-5 py-4 font-bold ring-1 ring-black/10 transition active:scale-[0.98] disabled:opacity-40"
            >
              Retake
            </button>
            <button
              onClick={save}
              disabled={stage === "saving"}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-ok py-4 text-[17px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(12,131,31,0.8)] transition active:scale-[0.98] disabled:opacity-70"
            >
              {stage === "saving" ? (
                <span className="size-5 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
              ) : (
                <CheckIcon strokeWidth={3} />
              )}
              {stage === "saving" ? "Saving…" : "Save to Desk"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Review({
  data, image, onRotate, onReadAgain, busy, setField, setItem, setData,
}: {
  data: Invoice;
  image: string;
  onRotate: () => void;
  onReadAgain: () => void;
  busy: boolean;
  setField: (k: keyof Invoice, v: string) => void;
  setItem: (i: number, k: keyof Item, v: string) => void;
  setData: React.Dispatch<React.SetStateAction<Invoice | null>>;
}) {
  const [zoom, setZoom] = useState(false);
  const [turned, setTurned] = useState(false);
  const rotate = () => { setTurned(true); onRotate(); };
  const [focused, setFocused] = useState(""); // last field tapped: shown red on the photo
  const warnings = checkInvoice(data);
  const labels: Record<string, string> = Object.fromEntries([
    ...GROUPS.flatMap((g) => g.fields.map((f) => [f.key, f.label])),
    ...data.items.flatMap((_, i) => ITEM_FIELDS.map((f) => [`items.${i}.${f.key}`, `Item ${i + 1} · ${f.label}`])),
  ]);
  const group = (g: (typeof GROUPS)[number]) => (
    <section key={g.title} className="card p-4">
      <h3 className="mb-3 text-[15px] font-extrabold tracking-tight">{g.title}</h3>
      <div className="grid grid-cols-2 gap-2.5">
        {g.fields.map((f) => (
          <Field
            key={f.key}
            label={f.label}
            value={data[f.key]}
            numeric={NUMERIC.has(f.key)}
            wide={f.key === "supplier_name" || f.key === "invoice_no" || f.key === "transport_mode" || f.key === "invoice_total"}
            onChange={(v) => setField(f.key, v)}
            onFocus={() => setFocused(f.key)}
          />
        ))}
      </div>
    </section>
  );

  return (
    <div className="animate-up space-y-4">
      <div className="card flex items-center gap-3 p-3">
        <button onClick={() => setZoom(true)} className="shrink-0 overflow-hidden rounded-xl ring-1 ring-black/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="Scanned document" className="h-16 w-12 object-cover" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-extrabold tracking-tight">{data.supplier_name || "Review details"}</div>
          <div className="text-sm text-black/50">
            {rupees(data.invoice_total) || "Check every field"} · tap photo to see what was read
          </div>
        </div>
        <button onClick={rotate} disabled={busy} aria-label="Rotate photo" className="flex shrink-0 flex-col items-center gap-0.5 rounded-xl bg-black/5 px-3 py-2 text-[11px] font-bold transition active:scale-95 disabled:opacity-40">
          <RotateIcon width={18} height={18} /> Rotate
        </button>
      </div>

      {turned && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#fff4e0] p-3 pl-4 ring-1 ring-[#f3d49a]">
          <p className="min-w-0 flex-1 text-sm text-[#8a5a10]">
            <b className="text-[#7a4a00]">Photo was sideways? Read it again.</b> Numbers read from a sideways photo can be wrong. This replaces anything you typed.
          </p>
          <button onClick={onReadAgain} disabled={busy} className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Read again</button>
        </div>
      )}

      {warnings.length ? (
        <div className="flex gap-3 rounded-2xl bg-[#fff4e0] p-4 ring-1 ring-[#f3d49a]">
          <AlertIcon className="mt-0.5 shrink-0 text-[#b26a00]" />
          <div>
            <div className="font-bold text-[#7a4a00]">Please double-check</div>
            <ul className="mt-1 space-y-0.5 text-sm text-[#8a5a10]">
              {warnings.map((w) => <li key={w}>• {w}</li>)}
            </ul>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-ok-soft p-4 ring-1 ring-ok/15">
          <span className="grid size-6 place-items-center rounded-full bg-ok text-white"><CheckIcon width={14} height={14} strokeWidth={3.5} /></span>
          <div className="text-sm font-semibold text-ok">Totals match. Looks good to save.</div>
        </div>
      )}

      {group(GROUPS[0])}
      {group(GROUPS[1])}

      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[15px] font-extrabold tracking-tight">Items <span className="text-black/35">· {data.items.length}</span></h3>
          <button
            onClick={() => setData((d) => d && { ...d, items: [...d.items, { ...EMPTY_ITEM }] })}
            className="flex items-center gap-1 rounded-full bg-black/5 px-3 py-1.5 text-[13px] font-bold"
          >
            <PlusIcon width={14} height={14} strokeWidth={3} /> Add
          </button>
        </div>
        <div className="space-y-3">
          {data.items.map((it, i) => (
            <div key={i} className="rounded-xl bg-canvas p-2.5">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wide text-black/45">Item {i + 1}</span>
                <button
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => setData((d) => d && { ...d, items: d.items.filter((_, j) => j !== i) })}
                  className="text-black/35 hover:text-[#d63b3b]"
                >
                  <TrashIcon width={16} height={16} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ITEM_FIELDS.map((f) => (
                  <Field
                    key={f.key}
                    label={f.label}
                    value={it[f.key]}
                    numeric={NUMERIC.has(f.key)}
                    wide={f.key === "description" || f.key === "part_no"}
                    onChange={(v) => setItem(i, f.key, v)}
                    onFocus={() => setFocused(`items.${i}.${f.key}`)}
                  />
                ))}
              </div>
            </div>
          ))}
          {!data.items.length && <p className="py-3 text-center text-sm text-black/45">No items found.</p>}
        </div>
      </section>

      {group(GROUPS[2])}

      {zoom && (
        <div className="fixed inset-0 z-50 flex flex-col gap-2 bg-black/90 p-3 pt-[calc(env(safe-area-inset-top)+12px)]">
          <button onClick={() => setZoom(false)} className="self-end rounded-full bg-white px-4 py-2 text-sm font-bold">Close</button>
          <PhotoMarks image={image} boxes={data.boxes ?? []} active={focused} labels={labels} onRotate={rotate} className="mx-auto min-h-0 w-full max-w-3xl flex-1" />
        </div>
      )}
    </div>
  );
}

function Field({
  label, value, onChange, onFocus, numeric, wide,
}: { label: string; value: string; onChange: (v: string) => void; onFocus?: () => void; numeric?: boolean; wide?: boolean }) {
  return (
    <label
      className={`block rounded-xl bg-white px-3 py-2 ring-1 transition focus-within:ring-2 focus-within:ring-ink ${
        value ? "ring-black/10" : "ring-[#f0b84a] bg-[#fffaf0]"
      } ${wide ? "col-span-2" : ""}`}
    >
      <span className="block text-[11px] font-bold uppercase tracking-wide text-black/45">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        inputMode={numeric ? "decimal" : undefined}
        placeholder="Not found"
        className="w-full bg-transparent text-[16px] font-semibold outline-none placeholder:font-medium placeholder:text-black/25"
      />
    </label>
  );
}
