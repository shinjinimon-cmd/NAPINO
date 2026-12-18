"use client";

import { useState } from "react";
import { Logo } from "@/components/ui";

export default function LoginPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (r?.ok) {
      // Phones land on Scan, office computers on Desk.
      window.location.replace(window.innerWidth >= 1024 ? "/desk" : "/");
      return;
    }
    setBusy(false);
    setError(r ? "Wrong passcode" : "No internet connection");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-5 py-10">
      <form onSubmit={submit} className="animate-up w-full max-w-sm">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="text-[20px] font-extrabold tracking-tight">ScanDesk</span>
        </div>
        <h1 className="mt-8 text-[30px] font-extrabold leading-tight tracking-tight">Welcome 👋</h1>
        <p className="mt-1 text-[15px] text-black/55">Enter your team passcode. You only need to do this once on each device.</p>

        <input
          type="password"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Passcode"
          className={`mt-6 w-full rounded-2xl bg-white px-4 py-4 text-[18px] font-semibold outline-none ring-1 transition focus:ring-2 ${
            error ? "ring-[#d63b3b]" : "ring-black/10 focus:ring-ink"
          }`}
        />
        {error && <p className="mt-2 text-sm font-semibold text-[#d63b3b]">{error}</p>}

        <button
          disabled={!code || busy}
          className="mt-4 flex w-full items-center justify-center rounded-2xl bg-ink py-4 text-[17px] font-extrabold text-white transition active:scale-[0.99] disabled:opacity-40"
        >
          {busy ? <span className="size-5 animate-spin rounded-full border-[3px] border-white/30 border-t-white" /> : "Continue"}
        </button>
      </form>
    </main>
  );
}
