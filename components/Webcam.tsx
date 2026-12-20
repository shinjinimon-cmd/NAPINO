"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraIcon, CheckIcon, RotateIcon } from "@/components/ui";
import { rotateJpeg } from "@/lib/rotate";

const ERRORS: Record<string, string> = {
  NotAllowedError: "Camera permission was blocked. Click the camera icon in the address bar, choose Allow, then press Try again.",
  SecurityError: "Camera permission was blocked. Click the camera icon in the address bar, choose Allow, then press Try again.",
  NotFoundError: "No webcam found. Plug one in (it can take a few seconds to appear) and press Try again.",
  NotReadableError: "The webcam is busy in another app (Zoom, Teams, Camera app…). Close it and press Try again.",
  AbortError: "The webcam didn't start. Unplug it, plug it back in and press Try again.",
  OverconstrainedError: "This webcam couldn't start. Pick another camera from the list or press Try again.",
};

const KEY = "scandesk-camera";

/**
 * Open a camera, best quality first, then simpler requests so any webcam works:
 * old/cheap webcams and some drivers reject high-resolution requests, a saved camera may be unplugged.
 */
async function openCamera(id: string): Promise<MediaStream> {
  const dev = id ? { deviceId: { exact: id } } : { facingMode: { ideal: "environment" } };
  const tries: MediaStreamConstraints[] = [
    { video: { ...dev, width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 30 } } },
    { video: { ...dev, width: { ideal: 1920 }, height: { ideal: 1080 } } },
    { video: id ? { deviceId: { exact: id } } : true },
    { video: true }, // any camera at all
  ];
  let last: unknown;
  for (const t of tries) {
    try {
      return await navigator.mediaDevices.getUserMedia({ ...t, audio: false });
    } catch (e) {
      last = e;
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") break; // retrying won't help
    }
  }
  throw last;
}

/** Full-screen webcam capture. Returns a JPEG data URL. */
export function Webcam({ onCapture, onClose }: { onCapture: (dataUrl: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [want, setWant] = useState(() => (typeof localStorage !== "undefined" && localStorage.getItem(KEY)) || ""); // camera the user picked
  const [active, setActive] = useState(""); // camera actually running
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [shot, setShot] = useState("");
  const [count, setCount] = useState(0);
  const [mirror, setMirror] = useState(false);
  const [res, setRes] = useState("");
  const [attempt, setAttempt] = useState(0);

  const listCameras = useCallback(async () => {
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    setDevices(all.filter((d) => d.kind === "videoinput" && d.deviceId));
  }, []);

  // Start (or switch) the camera.
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setError("");
    setRes("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("The webcam only works on the secure (https://) link. Open the site's https address.");
      return;
    }
    openCamera(want)
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        const track = s.getVideoTracks()[0];
        track.onended = () => !cancelled && setError("The webcam was disconnected. Plug it back in and press Try again.");
        const v = video.current!;
        v.srcObject = s;
        await v.play().catch(() => {});
        const set = track.getSettings();
        setActive(set.deviceId ?? "");
        if (set.deviceId) localStorage.setItem(KEY, set.deviceId);
        await listCameras(); // labels are only available after permission
        // Some webcams connect but never send a picture: wait up to 6s for the first frame.
        for (let i = 0; i < 30 && !v.videoWidth && !cancelled; i++) await new Promise((r) => setTimeout(r, 200));
        if (cancelled) return;
        if (!v.videoWidth) return setError("This camera isn't sending a picture. Pick another camera from the list, or replug it and press Try again.");
        setRes(`${v.videoWidth}×${v.videoHeight}`);
        setReady(true);
      })
      .catch((e: DOMException) => {
        if (cancelled) return;
        localStorage.removeItem(KEY);
        setError(ERRORS[e?.name] ?? `Couldn't open the webcam (${e?.name || "unknown error"}). Press Try again.`);
        listCameras();
      });
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, [want, attempt, listCameras]);

  // Webcam plugged in or out while the screen is open: refresh the list.
  useEffect(() => {
    const md = navigator.mediaDevices;
    md?.addEventListener?.("devicechange", listCameras);
    return () => md?.removeEventListener?.("devicechange", listCameras);
  }, [listCameras]);
  const snap = useCallback(() => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    const s = Math.min(1, 2400 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * s);
    c.height = Math.round(v.videoHeight * s);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); // never mirrored: text must read correctly
    setShot(c.toDataURL("image/jpeg", 0.9));
  }, []);

  // 3-2-1 timer so someone holding the paper with both hands can still snap.
  useEffect(() => {
    if (!count) return;
    const t = setTimeout(() => (count === 1 ? (setCount(0), snap()) : setCount(count - 1)), 1000);
    return () => clearTimeout(t);
  }, [count, snap]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (shot && e.key === "Enter") onCapture(shot);
      else if (!shot && ready && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        snap();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [shot, ready, snap, onClose, onCapture]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0e0e0e] text-white">
      <div className="flex items-center gap-3 px-5 py-4">
        <span className="grid size-9 place-items-center rounded-xl bg-brand text-ink"><CameraIcon /></span>
        <div className="flex-1">
          <div className="text-[17px] font-extrabold tracking-tight">{shot ? "Is it sharp and readable?" : "Scan with webcam"}</div>
          <div className="text-[13px] text-white/50">
            {shot ? "Check the numbers are clear before using it" : "Hold the invoice flat, fill the frame, keep it still"}
          </div>
        </div>
        {!shot && devices.length > 1 && (
          <select
            value={active}
            onChange={(e) => setWant(e.target.value)}
            className="max-w-56 truncate rounded-full bg-white/10 px-3 py-2 text-sm font-semibold outline-none"
          >
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId} className="text-ink">{d.label || `Camera ${i + 1}`}</option>
            ))}
          </select>
        )}
        <button onClick={onClose} className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20">Close</button>
      </div>

      <div className="relative mx-5 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-3xl bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shot && <img src={shot} alt="Captured invoice" className="h-full w-full object-contain" />}
        <video
          ref={video}
          playsInline
          muted
          className={`h-full w-full object-contain ${shot ? "hidden" : ""} ${mirror ? "-scale-x-100" : ""}`}
        />

        {!shot && ready && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative aspect-[1/1.414] h-[86%] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
              {["left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl",
                "left-0 bottom-0 border-l-4 border-b-4 rounded-bl-2xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl"].map((c) => (
                <span key={c} className={`absolute size-10 border-brand ${c}`} />
              ))}
            </div>
          </div>
        )}

        {count > 0 && (
          <div key={count} className="animate-pop absolute grid size-32 place-items-center rounded-full bg-black/60 text-6xl font-black text-brand">
            {count}
          </div>
        )}

        {!ready && !error && !shot && (
          <div className="absolute flex flex-col items-center gap-3 text-white/60">
            <span className="size-8 animate-spin rounded-full border-4 border-white/15 border-t-brand" />
            <span className="text-sm font-semibold">Starting webcam… allow camera access if asked</span>
          </div>
        )}
        {error && (
          <div className="absolute max-w-md px-6 text-center">
            <div className="text-lg font-extrabold">Webcam unavailable</div>
            <p className="mt-2 text-sm text-white/60">{error}</p>
            <button onClick={() => setAttempt((a) => a + 1)} className="mt-4 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-ink">
              Try again
            </button>
          </div>
        )}
        {res && !shot && <span className="absolute bottom-3 left-3 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white/60">{res}</span>}
      </div>

      <div className="flex items-center justify-center gap-3 px-5 py-5">
        {shot ? (
          <>
            <button onClick={() => setShot("")} className="rounded-2xl bg-white/10 px-6 py-4 font-bold hover:bg-white/20">Retake</button>
            <button
              onClick={() => rotateJpeg(shot, 1).then(setShot)}
              className="flex items-center gap-2 rounded-2xl bg-white/10 px-6 py-4 font-bold hover:bg-white/20"
            >
              <RotateIcon /> Rotate
            </button>
            <button
              onClick={() => onCapture(shot)}
              className="flex items-center gap-2 rounded-2xl bg-ok px-8 py-4 text-[17px] font-extrabold shadow-[0_8px_24px_-8px_rgba(12,131,31,0.9)] hover:brightness-110"
            >
              <CheckIcon strokeWidth={3} /> Use this photo <kbd className="ml-1 rounded bg-white/20 px-1.5 text-xs">Enter</kbd>
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setMirror((m) => !m)}
              disabled={!ready}
              className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-bold hover:bg-white/20 disabled:opacity-30"
            >
              {mirror ? "Mirror: on" : "Mirror: off"}
            </button>
            <button
              onClick={snap}
              disabled={!ready || count > 0}
              aria-label="Take photo"
              className="group grid size-20 place-items-center rounded-full bg-white ring-4 ring-white/25 transition active:scale-95 disabled:opacity-30"
            >
              <span className="size-16 rounded-full bg-brand transition group-hover:scale-95" />
            </button>
            <button
              onClick={() => setCount(3)}
              disabled={!ready || count > 0}
              className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-bold hover:bg-white/20 disabled:opacity-30"
            >
              3s timer
            </button>
          </>
        )}
      </div>
      {!shot && ready && <p className="-mt-2 pb-4 text-center text-xs text-white/40">Press <b>Space</b> to snap · <b>Esc</b> to close</p>}
    </div>
  );
}
