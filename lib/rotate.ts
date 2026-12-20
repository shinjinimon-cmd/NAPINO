import type { Box } from "./schema";

/** Turn highlight boxes (0–1000 coords) clockwise together with their photo. turns = number of 90° steps. */
export function rotateBoxes(boxes: Box[], turns: number): Box[] {
  let out = boxes;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    out = out.map((b) => ({ ...b, x0: 1000 - b.y1, y0: b.x0, x1: 1000 - b.y0, y1: b.x1 }));
  }
  return out;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't open this image"));
    img.src = src;
  });
}

/** The photo itself turned clockwise, as a new JPEG data URL. */
export async function rotateJpeg(src: string, turns: number): Promise<string> {
  const t = ((turns % 4) + 4) % 4;
  if (!t) return src;
  const img = await loadImage(src);
  const c = document.createElement("canvas");
  c.width = t % 2 ? img.naturalHeight : img.naturalWidth;
  c.height = t % 2 ? img.naturalWidth : img.naturalHeight;
  const g = c.getContext("2d")!;
  g.translate(c.width / 2, c.height / 2);
  g.rotate((t * Math.PI) / 2);
  g.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return c.toDataURL("image/jpeg", 0.9);
}
