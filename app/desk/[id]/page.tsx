"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { checkInvoice } from "@/lib/checks";
import { DeleteSheet } from "@/components/DeleteSheet";
import { GROUPS, ITEM_FIELDS, fieldKeys, type Invoice } from "@/lib/schema";
import {
  AlertIcon, BackIcon, CheckIcon, CopyIcon, Header, ImageIcon, Toast, TrashIcon, copyText, rupees, timeAgo, type ToastMsg,
} from "@/components/ui";

type Scan = {
  id: string; created_at: string; data: Invoice; copied: string[]; done: boolean; image_url: string | null;
  deleted_at: string | null; delete_reason: string | null;
};

export default function DocPageRoute() {
  return (
    <Suspense>
      <DocPage />
    </Suspense>
  );
}

function DocPage() {
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<Scan | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<string[]>([]);
  const [flash, setFlash] = useState("");
  const [photo, setPhoto] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [toast, setToast] = useState<ToastMsg>(null);
  const latest = useRef<string[]>([]);
  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    fetch(`/api/scans/${id}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
      .then((s: Scan) => { setScan(s); setCopied(s.copied); latest.current = s.copied; })
      .catch((e) => setError(String(e || "Couldn't load")));
  }, [id]);

  const patch = (body: object) =>
    fetch(`/api/scans/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => { if (!r.ok) throw new Error(); })
      .catch(() => setToast({ msg: "Not synced, check internet", tone: "err" }));

  const setCopiedSync = (next: string[]) => {
    latest.current = next;
    setCopied(next);
    patch({ copied: next });
  };

  async function copy(key: string, value: string) {
    await copyText(value);
    setFlash(key);
    setTimeout(() => setFlash((f) => (f === key ? "" : f)), 900);
    if (!latest.current.includes(key)) setCopiedSync([...latest.current, key]);
  }

  async function setDone(done: boolean) {
    setScan((s) => s && { ...s, done });
    await patch({ done });
    setToast({ msg: done ? "Marked as done" : "Moved back to To fill", tone: "ok" });
  }

  // reason = string deletes, null restores. Only updates the screen once the server confirms.
  async function setDeleted(reason: string | null) {
    const r = await fetch(`/api/scans/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ delete: reason }),
    }).catch(() => null);
    if (!r?.ok) {
      setToast({ msg: r ? (await r.json()).error : "No internet, not deleted", tone: "err" });
      return false;
    }
    setScan((s) => s && { ...s, deleted_at: reason ? new Date().toISOString() : null, delete_reason: reason });
    setToast({ msg: reason ? "Entry deleted" : "Entry restored", tone: "ok" });
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  if (error) {
    return (
      <>
        <Header />
        <main className="mx-auto w-full max-w-2xl px-4 pt-8">
          <p className="rounded-xl bg-[#fdecec] px-4 py-3 text-sm font-semibold text-[#b42318]">{error}</p>
          <Link href="/desk" className="mt-4 inline-block font-bold text-ok">← Back to Desk</Link>
        </main>
      </>
    );
  }

  if (!scan) {
    return (
      <>
        <Header />
        <main className="mx-auto w-full max-w-2xl space-y-3 px-4 pt-5">
          {[56, 180, 260, 200].map((h, i) => <div key={i} className="card animate-pulse" style={{ height: h }} />)}
        </main>
      </>
    );
  }

  const d = scan.data;
  const keys = fieldKeys(d);
  const n = copied.filter((k) => keys.includes(k)).length;
  const all = keys.length > 0 && n === keys.length;
  const warnings = checkInvoice(d);

  const row = (key: string, label: string, value: string) => {
    const isCopied = copied.includes(key);
    return (
      <button
        key={`${key}-${flash === key}`}
        disabled={!value}
        onClick={() => copy(key, value)}
        className={`group flex w-full items-center gap-3 px-4 py-3 text-left transition disabled:cursor-default ${
          isCopied ? "bg-ok-soft" : "hover:bg-black/[0.025] active:bg-black/[0.05]"
        } ${flash === key ? "animate-pop" : ""}`}
      >
        <div className="min-w-0 flex-1">
          <div className={`text-[11px] font-bold uppercase tracking-wide ${isCopied ? "text-ok/80" : "text-black/45"}`}>{label}</div>
          <div className={`break-words text-[17px] font-semibold leading-snug ${value ? (isCopied ? "text-ok" : "text-ink") : "text-black/25"}`}>
            {value || "Not on document"}
          </div>
        </div>
        {value && (
          <span
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
              flash === key
                ? "bg-ink text-white"
                : isCopied
                  ? "bg-ok text-white"
                  : "bg-black/[0.05] text-black/60 group-hover:bg-ink group-hover:text-white"
            }`}
          >
            {isCopied || flash === key ? <CheckIcon width={14} height={14} strokeWidth={3.5} /> : <CopyIcon width={14} height={14} />}
            {flash === key ? "Copied!" : isCopied ? "Copied" : "Copy"}
          </span>
        )}
      </button>
    );
  };

  const section = (title: string, children: React.ReactNode) => (
    <section key={title} className="card overflow-hidden">
      <h3 className="border-b border-black/5 px-4 py-2.5 text-[13px] font-extrabold uppercase tracking-wide text-black/60">{title}</h3>
      <div className="divide-y divide-black/5">{children}</div>
    </section>
  );
  const group = (g: (typeof GROUPS)[number]) => section(g.title, g.fields.map((f) => row(f.key, f.label, d[f.key])));

  return (
    <>
      <Header />
      <Toast toast={toast} onDone={clearToast} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-4">
        <Link href="/desk" className="inline-flex items-center gap-1 text-sm font-bold text-black/50 hover:text-ink">
          <BackIcon width={16} height={16} strokeWidth={2.5} /> Desk
        </Link>

        <div className="mt-2 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-extrabold leading-tight tracking-tight">{d.supplier_name || "Unknown supplier"}</h1>
            <div className="mt-0.5 text-sm text-black/55">
              <span className="font-mono font-semibold text-ink">{d.invoice_no}</span>
              {d.invoice_total && ` · ${rupees(d.invoice_total)}`}
            </div>
          </div>
          {scan.image_url && (
            <button onClick={() => setPhoto(true)} className="card flex shrink-0 items-center gap-1.5 px-3 py-2 text-sm font-bold">
              <ImageIcon width={16} height={16} /> Photo
            </button>
          )}
        </div>

        {scan.deleted_at && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[#fdecec] p-4 ring-1 ring-[#f5c2c0]">
            <TrashIcon className="mt-0.5 shrink-0 text-[#b42318]" />
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-[#912018]">Deleted {timeAgo(scan.deleted_at)}</div>
              <div className="mt-0.5 break-words text-sm text-[#b42318]">Reason: {scan.delete_reason}</div>
            </div>
            <button onClick={() => setDeleted(null)} className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-ink ring-1 ring-black/10">
              Restore
            </button>
          </div>
        )}

        {/* progress */}
        <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-20 -mx-4 mt-4 bg-canvas/90 px-4 py-2 backdrop-blur-xl">
          <div className="card flex items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-extrabold">{all ? "All fields copied 🎉" : `${n} of ${keys.length} copied`}</span>
                {n > 0 && (
                  <button onClick={() => setCopiedSync([])} className="text-xs font-bold text-black/40 hover:text-ink">Reset</button>
                )}
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/[0.06]">
                <div className="h-full rounded-full bg-ok transition-all duration-300" style={{ width: `${keys.length ? (n / keys.length) * 100 : 0}%` }} />
              </div>
            </div>
          </div>
        </div>

        {warnings.length > 0 && (
          <div className="mt-2 flex gap-3 rounded-2xl bg-[#fff4e0] p-4 ring-1 ring-[#f3d49a]">
            <AlertIcon className="mt-0.5 shrink-0 text-[#b26a00]" />
            <div className="text-sm text-[#8a5a10]">
              <span className="font-bold text-[#7a4a00]">Check against the photo: </span>
              {warnings.join(" · ")}
            </div>
          </div>
        )}

        <div className="mt-3 space-y-3">
          {group(GROUPS[0])}
          {group(GROUPS[1])}
          {d.items.map((it, i) =>
            section(
              d.items.length > 1 ? `Item ${i + 1} of ${d.items.length}` : "Item",
              ITEM_FIELDS.map((f) => row(`items.${i}.${f.key}`, f.label, it[f.key])),
            ),
          )}
          {group(GROUPS[2])}
        </div>

        <button
          onClick={() => setDone(!scan.done)}
          className={`mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[16px] font-extrabold transition active:scale-[0.99] ${
            scan.done ? "bg-white ring-1 ring-black/10" : all ? "bg-ok text-white shadow-[0_8px_20px_-8px_rgba(12,131,31,0.8)]" : "bg-ink text-white"
          }`}
        >
          {!scan.done && <CheckIcon strokeWidth={3} />}
          {scan.done ? "Move back to To fill" : "Mark as done"}
        </button>

        {!scan.deleted_at && (
          <button
            onClick={() => setAskDelete(true)}
            className="mx-auto mt-4 flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-[#c0362c] hover:bg-[#fdecec]"
          >
            <TrashIcon width={16} height={16} /> Delete entry
          </button>
        )}
      </main>

      {askDelete && (
        <DeleteSheet
          name={`${d.supplier_name || "Unknown supplier"}${d.invoice_no ? ` · ${d.invoice_no}` : ""}`}
          onClose={() => setAskDelete(false)}
          onConfirm={async (reason) => (await setDeleted(reason)) && setAskDelete(false)}
        />
      )}

      {photo && scan.image_url && (
        <div className="fixed inset-0 z-50 overflow-auto bg-black/90 p-4" onClick={() => setPhoto(false)}>
          <div className="mx-auto flex max-w-3xl justify-end gap-2 pb-3">
            <a href={scan.image_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white">
              Open full size
            </a>
            <button className="rounded-full bg-white px-4 py-2 text-sm font-bold">Close</button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={scan.image_url} alt="Scanned document" className="mx-auto w-full max-w-3xl rounded-xl" />
        </div>
      )}
    </>
  );
}

