"use client";

import { useEffect, useState } from "react";
import { TrashIcon } from "@/components/ui";

const REASONS = ["Duplicate scan", "Wrong document", "Photo blurry / unreadable", "Wrong details read", "Test entry"];

export function DeleteSheet({
  name, onClose, onConfirm,
}: { name: string; onClose: () => void; onConfirm: (reason: string) => Promise<unknown> }) {
  const [pick, setPick] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const reason = [pick, note.trim()].filter(Boolean).join(": ");
  const ok = reason.length >= 3 && !busy;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  async function submit() {
    if (!ok) return;
    setBusy(true);
    await onConfirm(reason);
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="del-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-up w-full max-w-md rounded-t-[28px] bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-2xl sm:rounded-[28px]"
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-black/10 sm:hidden" />
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fdecec] text-[#c0362c]"><TrashIcon width={22} height={22} /></span>
          <div className="min-w-0">
            <h2 id="del-title" className="text-[19px] font-extrabold tracking-tight">Delete this entry?</h2>
            <p className="truncate text-sm text-black/50">{name}</p>
          </div>
        </div>

        <div className="mt-5 text-[13px] font-bold uppercase tracking-wide text-black/45">Why are you deleting it?</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button
              key={r}
              onClick={() => setPick(pick === r ? "" : r)}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                pick === r ? "bg-ink text-white" : "bg-black/[0.05] text-black/70 hover:bg-black/10"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={250}
          placeholder={pick ? "Add a note (optional)" : "Or type the reason…"}
          className="mt-3 w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-ink"
        />
        <p className="mt-1 text-xs text-black/40">It moves to the Deleted tab with this reason and can be restored.</p>

        <div className="mt-5 flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-2xl py-3.5 font-bold ring-1 ring-black/10 hover:bg-black/[0.03]">Cancel</button>
          <button
            onClick={submit}
            disabled={!ok}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#d63b3b] py-3.5 font-extrabold text-white transition hover:brightness-105 active:scale-[0.99] disabled:opacity-35"
          >
            {busy ? <span className="size-5 animate-spin rounded-full border-[3px] border-white/30 border-t-white" /> : "Delete entry"}
          </button>
        </div>
      </div>
    </div>
  );
}