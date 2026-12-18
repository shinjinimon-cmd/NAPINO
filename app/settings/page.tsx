"use client";

import { useCallback, useEffect, useState } from "react";
import { SETTINGS, type SettingKey, type Settings } from "@/lib/settings";
import { CameraIcon, Header, Toast, type ToastMsg } from "@/components/ui";

const ICONS: Record<SettingKey, React.ReactNode> = { show_webcam_on_phone: <CameraIcon /> };

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<SettingKey | "">("");
  const [toast, setToast] = useState<ToastMsg>(null);
  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    fetch("/api/settings")
      .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
      .then(setS)
      .catch((e) => setError(String(e || "Couldn't load settings")));
  }, []);

  async function toggle(key: SettingKey) {
    if (!s || saving) return;
    const value = !s[key];
    setS({ ...s, [key]: value }); // flip now, undo if the server says no
    setSaving(key);
    const r = await fetch("/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, value }),
    }).catch(() => null);
    setSaving("");
    if (r?.ok) setToast({ msg: "Saved for the whole team", tone: "ok" });
    else {
      setS((cur) => cur && { ...cur, [key]: !value });
      setToast({ msg: "Not saved, check internet", tone: "err" });
    }
  }

  return (
    <>
      <Header />
      <Toast toast={toast} onDone={clearToast} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-5">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Settings</h1>
        <p className="mt-1 text-[15px] text-black/55">Changes apply to everyone on every device.</p>

        {error && <p className="mt-4 rounded-xl bg-[#fdecec] px-4 py-3 text-sm font-semibold text-[#b42318]">{error}</p>}

        <section className="card mt-5 divide-y divide-black/5 overflow-hidden">
          {!s && !error && <div className="h-24 animate-pulse" />}
          {s &&
            (Object.keys(SETTINGS) as SettingKey[]).map((key) => {
              const on = s[key];
              return (
                <button
                  key={key}
                  role="switch"
                  aria-checked={on}
                  onClick={() => toggle(key)}
                  className="flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-black/[0.02]"
                >
                  <span className={`grid size-11 shrink-0 place-items-center rounded-2xl transition ${on ? "bg-brand text-ink" : "bg-black/5 text-black/40"}`}>
                    {ICONS[key]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{SETTINGS[key].label}</span>
                    <span className="mt-0.5 block text-sm text-black/50">{SETTINGS[key].help}</span>
                  </span>
                  <span className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${on ? "bg-ok" : "bg-black/15"} ${saving === key ? "opacity-60" : ""}`}>
                    <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${on ? "left-[24px]" : "left-1"}`} />
                  </span>
                </button>
              );
            })}
        </section>
      </main>
    </>
  );
}
