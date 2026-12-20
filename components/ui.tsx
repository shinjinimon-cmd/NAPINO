"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode, type SVGProps } from "react";

const ico = (d: ReactNode) =>
  function Icon(p: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={18} height={18} {...p}>
        {d}
      </svg>
    );
  };

export const CameraIcon = ico(<><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3.5" /></>);
export const ImageIcon = ico(<><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" /></>);
export const RotateIcon = ico(<><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" /><path d="M21 3v5h-5" /></>);
export const CheckIcon = ico(<path d="M20 6 9 17l-5-5" />);
export const CopyIcon = ico(<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>);
export const BackIcon = ico(<path d="m15 18-6-6 6-6" />);
export const AlertIcon = ico(<><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>);
export const ChevronIcon = ico(<path d="m9 18 6-6-6-6" />);
export const PlusIcon = ico(<path d="M12 5v14M5 12h14" />);
export const TrashIcon = ico(<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />);
export const GearIcon = ico(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>);
export const DocIcon = ico(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>);

export function Logo() {
  return (
    <span className="grid size-8 place-items-center rounded-[10px] bg-brand text-ink shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]">
      <DocIcon width={17} height={17} strokeWidth={2.4} />
    </span>
  );
}

export function Header() {
  const path = usePathname();
  const tabs: [string, string][] = [["/", "Scan"], ["/desk", "Desk"]];
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/85 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2.5 px-4">
        <Link href="/" className="flex items-center gap-2">
          <Logo />
          <span className="text-[17px] font-extrabold tracking-tight">ScanDesk</span>
        </Link>
        <nav className="ml-auto flex rounded-full bg-black/[0.05] p-1 text-sm font-semibold">
          {tabs.map(([href, label]) => {
            const on = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} className={`rounded-full px-4 py-1.5 transition ${on ? "bg-white shadow-sm" : "text-black/50 hover:text-black"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/settings"
          aria-label="Settings"
          className={`grid size-9 place-items-center rounded-full transition ${path.startsWith("/settings") ? "bg-ink text-white" : "bg-black/[0.05] text-black/60 hover:text-black"}`}
        >
          <GearIcon width={17} height={17} />
        </Link>
      </div>
    </header>
  );
}

export type ToastMsg = { msg: string; tone: "ok" | "err" } | null;

export function Toast({ toast, onDone }: { toast: ToastMsg; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [toast, onDone]);
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-50 flex justify-center px-4">
      <div className={`animate-up flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${toast.tone === "ok" ? "bg-ok" : "bg-[#d63b3b]"}`}>
        {toast.tone === "ok" ? <CheckIcon width={16} height={16} strokeWidth={3} /> : <AlertIcon width={16} height={16} />}
        {toast.msg}
      </div>
    </div>
  );
}

/** Clipboard API, with a fallback for plain-http LAN testing. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const rupees = (s: string) => {
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return s && !isNaN(n) ? `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "";
};
