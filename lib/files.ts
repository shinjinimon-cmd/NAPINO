import { loadImage, rotateJpeg } from "./rotate";

/** One page of a PDF, one sheet of an Excel file, or a photo: a picture plus the exact text when the file has it. */
export type Page = { img: string; text: string; name: string; sideways: boolean };

export const MAX_PAGES = 3; // per invoice
const MAX_SHOWN = 12;
const MAX_CHARS = 3_600_000; // Vercel refuses requests over 4.5 MB

export const ACCEPT = "image/*,.pdf,.xlsx,.xls,.xlsm,.csv,application/pdf";

/** Photo, PDF or Excel/CSV → pages the AI can read and staff can look at. */
export async function readFile(file: File): Promise<Page[]> {
  if (file.size > 25 * 1024 * 1024) throw new Error("This file is too big (over 25 MB)");
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return pdfPages(file);
  if (/\.(xlsx|xlsm|xls|csv)$/.test(name)) return sheetPages(file);
  if (file.type.startsWith("image/")) return [await photo(file)];
  throw new Error("Please use a photo, PDF or Excel file");
}

/** Shrink the photo to a JPEG the AI reads well and that uploads fast on 4G. */
async function photo(file: File, max = 2000): Promise<Page> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvas(img.naturalWidth * s, img.naturalHeight * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return { img: c.toDataURL("image/jpeg", 0.85), text: "", name: file.name, sideways: c.width > c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

async function pdfPages(file: File): Promise<Page[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: "/pdfjs/cmaps/",
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
    iccUrl: "/pdfjs/iccs/",
  });
  try {
    const doc = await task.promise;
    const pages: Page[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_SHOWN); n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 2000 / Math.max(base.width, base.height) });
      const c = canvas(viewport.width, viewport.height);
      await page.render({ canvas: c, viewport }).promise;
      const text = (await page.getTextContent()).items
        .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : ""))
        .join("")
        .trim();
      // A scan saved as PDF has no text and may be sideways; a computer-made PDF is always upright.
      pages.push({ img: c.toDataURL("image/jpeg", 0.85), text, name: `Page ${n}`, sideways: text.length < 20 && c.width > c.height });
    }
    return pages;
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === "PasswordException") throw new Error("This PDF has a password. Save a copy without it, then try again");
    if (name === "InvalidPDFException") throw new Error("This PDF is damaged and can't be opened");
    console.error(e);
    throw new Error("Couldn't open this PDF");
  } finally {
    task.destroy();
  }
}

async function sheetPages(file: File): Promise<Page[]> {
  const XLSX = await import("xlsx");
  const { sheetRows } = await import("./sheet");
  const csv = file.name.toLowerCase().endsWith(".csv");
  let wb;
  try {
    // raw: keep CSV values exactly as typed (leading zeros, 12-digit e-way bill numbers).
    wb = csv
      ? XLSX.read(await file.text(), { type: "string", raw: true })
      : XLSX.read(await file.arrayBuffer(), { cellNF: true });
  } catch (e) {
    throw new Error(/password|encrypt/i.test(String(e)) ? "This Excel file has a password. Save a copy without it, then try again" : "Couldn't open this Excel file");
  }
  const pages = wb.SheetNames.filter((_, i) => !wb.Workbook?.Sheets?.[i]?.Hidden)
    .map((name) => ({ name, rows: sheetRows(XLSX, wb.Sheets[name]) }))
    .filter((s) => s.rows.length)
    .slice(0, MAX_SHOWN);
  if (!pages.length) throw new Error("This Excel file is empty");
  return pages.map(({ name, rows }) => {
    if (rows.length > 150 || rows[0].length > 40) throw new Error(`"${name}" is too long for one invoice (${rows.length} rows). Upload one invoice per file`);
    return { img: drawSheet(rows), text: rows.map((r) => r.join("\t").trimEnd()).join("\n"), name, sideways: false };
  });
}

/** Picture of a sheet, so staff can check values against it like a photo. */
function drawSheet(rows: string[][]): string {
  const PAD = 8, LINE = 22, MAX_W = 260, FONT = "16px Arial, sans-serif";
  const m = canvas(1, 1).getContext("2d")!;
  m.font = FONT;
  const widths = rows[0].map((_, c) => Math.min(MAX_W, Math.max(40, ...rows.map((r) => m.measureText(r[c]).width + PAD * 2))));
  const x = widths.reduce((a, w) => [...a, a[a.length - 1] + w], [0]);
  // Long text runs into the empty cells on its right, like Excel; after that it wraps.
  const cells = rows.map((r) =>
    r.map((t, c) => {
      if (!t) return null;
      let end = c + 1;
      while (end < r.length && !r[end]) end++;
      const room = x[end] - x[c] - PAD * 2;
      const lines: string[] = [];
      for (const part of t.split("\n")) {
        let line = "";
        for (const word of part.split(/(?<=\s)/).flatMap((w) => (m.measureText(w).width > room ? [...w] : [w]))) {
          if (line && m.measureText(line + word).width > room) { lines.push(line); line = ""; }
          line += word;
        }
        lines.push(line);
      }
      return { lines, end };
    }),
  );
  const heights = cells.map((r) => Math.max(1, ...r.map((c) => c?.lines.length ?? 0)) * LINE + PAD);
  const W = x[x.length - 1], H = heights.reduce((a, b) => a + b, 0);
  const s = Math.min(2, 2000 / Math.max(W, H));
  const c = canvas(W * s + 2, H * s + 2), g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.scale(s, s);
  g.font = FONT;
  g.textBaseline = "middle";
  g.strokeStyle = "#cfd4da";
  let y = 0;
  cells.forEach((r, i) => {
    r.forEach((cell, j) => {
      if (!cell) return;
      g.strokeRect(x[j], y, x[cell.end] - x[j], heights[i]);
      g.fillStyle = "#111";
      cell.lines.forEach((l, k) => g.fillText(l, x[j] + PAD, y + PAD / 2 + LINE * (k + 0.5)));
    });
    y += heights[i];
  });
  return c.toDataURL("image/jpeg", 0.9);
}

/** Pages one under another as a single picture (all the same width). The server places the marks the same way. */
async function stack(imgs: string[]): Promise<string> {
  if (imgs.length === 1) return imgs[0];
  const W = 1400;
  const els = await Promise.all(imgs.map(loadImage));
  const hs = els.map((e) => Math.round((W * e.naturalHeight) / e.naturalWidth));
  const c = canvas(W, hs.reduce((a, b) => a + b, 0)), g = c.getContext("2d")!;
  let y = 0;
  els.forEach((e, i) => { g.drawImage(e, 0, y, W, hs[i]); y += hs[i]; });
  return c.toDataURL("image/jpeg", 0.8);
}

async function reencode(src: string, q: number, scale: number) {
  const img = await loadImage(src);
  const c = canvas(img.naturalWidth * scale, img.naturalHeight * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", q);
}

/** Squeeze pictures only if together they are too big to send. */
async function fit(imgs: string[]): Promise<string[]> {
  let out = imgs;
  for (const [q, s] of [[0.7, 1], [0.55, 1], [0.5, 0.8], [0.4, 0.65]]) {
    if (out.reduce((n, i) => n + i.length, 0) <= MAX_CHARS) break;
    out = await Promise.all(imgs.map((i) => reencode(i, q, s)));
  }
  return out;
}

/** Turn the pages, then: what the AI reads (each page in full detail) and the one picture that gets saved. */
export async function prepare(pages: Page[], turns: number) {
  const images = await fit(await Promise.all(pages.map((p) => rotateJpeg(p.img, turns))));
  const [image] = await fit([await stack(images)]);
  return { images, image, text: pages.map((p) => p.text).filter(Boolean).join("\n\n--- next page ---\n\n") };
}
