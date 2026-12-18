"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fieldKeys, type Invoice } from "@/lib/schema";
import { CameraIcon, ChevronIcon, DocIcon, Header, rupees, timeAgo } from "@/components/ui";

type Row = { id: string; created_at: string; data: Invoice; copied: string[]; done: boolean; deleted_at: string | null; delete_reason: string | null };

export default function DeskPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<"todo" | "done" | "deleted">("todo");
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      fetch("/api/scans")
        .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
        .then((d: Row[]) => { setRows(d); setError(""); })
        .catch((e) => setError(String(e || "Couldn't load")));
    load();
    // ponytail: 5s polling; swap for Supabase Realtime if it ever feels slow.
    // Skip while the tab is in the background; refresh the moment it's opened again.
    const t = setInterval(() => !document.hidden && load(), 5000);
    const onShow = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onShow); };
  }, []);

  const live = rows?.filter((r) => !r.deleted_at) ?? [];
  const todo = live.filter((r) => !r.done);
  const done = live.filter((r) => r.done);
  const deleted = rows?.filter((r) => r.deleted_at) ?? [];
  const list = tab === "todo" ? todo : tab === "done" ? done : deleted;

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Desk</h1>
            <p className="mt-1 text-[15px] text-black/55">Open a document and click each field to copy it into your system.</p>
          </div>
          {/* Plain <a> (full load) so the Scan page reads #webcam and opens the camera straight away. */}
          <a
            href="/#webcam"
            className="flex shrink-0 items-center gap-2 rounded-2xl bg-brand px-4 py-3 text-sm font-extrabold shadow-[0_6px_16px_-8px_rgba(229,181,44,0.9)] transition hover:brightness-105 active:scale-[0.98]"
          >
            <CameraIcon width={18} height={18} /> <span className="hidden sm:inline">Scan with webcam</span><span className="sm:hidden">Webcam</span>
          </a>
        </div>

        <div className="mt-5 inline-flex rounded-full bg-black/[0.05] p-1 text-sm font-bold">
          {([["todo", "To fill", todo.length], ["done", "Done", done.length], ["deleted", "Deleted", deleted.length]] as const).map(([k, label, n]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 transition ${tab === k ? "bg-white shadow-sm" : "text-black/50"}`}
            >
              {label}
              <span className={`rounded-full px-2 py-0.5 text-[11px] ${tab === k ? (k === "todo" ? "bg-brand" : k === "done" ? "bg-ok text-white" : "bg-[#d63b3b] text-white") : "bg-black/5"}`}>{n}</span>
            </button>
          ))}
        </div>

        {error && <p className="mt-4 rounded-xl bg-[#fdecec] px-4 py-3 text-sm font-semibold text-[#b42318]">{error}</p>}

        <div className="mt-4 space-y-3">
          {rows === null && !error && [0, 1, 2].map((i) => <div key={i} className="card h-[92px] animate-pulse" />)}

          {rows !== null && list.length === 0 && (
            <div className="card flex flex-col items-center px-6 py-14 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-canvas text-black/40"><DocIcon width={26} height={26} /></span>
              <div className="mt-4 text-[17px] font-extrabold">{tab === "todo" ? "All caught up" : tab === "done" ? "Nothing done yet" : "Nothing deleted"}</div>
              <p className="mt-1 text-sm text-black/50">
                {tab === "todo" ? "New scans from the phone appear here automatically." : tab === "done" ? "Documents you mark as done land here." : "Deleted entries show here with their reason."}
              </p>
            </div>
          )}

          {list.map((r) => {
            const keys = fieldKeys(r.data);
            const n = r.copied.filter((k) => keys.includes(k)).length;
            const pct = keys.length ? Math.round((n / keys.length) * 100) : 0;
            return (
              <Link key={r.id} href={`/desk/${r.id}`} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[16px] font-extrabold tracking-tight">{r.data.supplier_name || "Unknown supplier"}</span>
                    {!r.done && !r.deleted_at && n === 0 && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase">New</span>}
                  </div>
                  <div className="mt-0.5 truncate text-[13px] text-black/55">
                    <span className="font-mono font-semibold text-ink">{r.data.invoice_no || "—"}</span>
                    {r.data.invoice_date && ` · ${r.data.invoice_date}`}
                    {r.data.invoice_total && ` · ${rupees(r.data.invoice_total)}`}
                  </div>
                  {r.deleted_at ? (
                    <div className="mt-2 flex items-start gap-2 rounded-xl bg-[#fdecec] px-3 py-2 text-[13px] text-[#b42318]">
                      <span className="min-w-0 flex-1 break-words"><b>Reason:</b> {r.delete_reason}</span>
                      <span className="shrink-0 text-[11px] font-bold text-[#b42318]/70">{timeAgo(r.deleted_at)}</span>
                    </div>
                  ) : (
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
                        <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${r.done ? 100 : pct}%` }} />
                      </div>
                      <span className="shrink-0 text-[11px] font-bold text-black/45">
                        {r.done ? "Done" : `${n}/${keys.length}`} · {timeAgo(r.created_at)}
                      </span>
                    </div>
                  )}
                </div>
                <ChevronIcon className="shrink-0 text-black/25 transition group-hover:translate-x-0.5 group-hover:text-black/60" />
              </Link>
            );
          })}
        </div>
      </main>
    </>
  );
}
