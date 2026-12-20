import type { Box, Item } from "./schema";

const FIELDS = ["part_no", "description", "hsn", "qty", "rate", "amount"] as const;

/**
 * Long invoices: the AI boxes every cell of the first and last item, but only qty for the items between
 * (far fewer tokens, so it finishes in time). The other cells are placed on the line between first and
 * last, at the height of that item's qty. This also follows a tilted photo.
 */
export function fillRows(boxes: Box[], items: Item[]): Box[] {
  const by = new Map(boxes.map((b) => [b.field, b]));
  const last = items.length - 1;
  const a = by.get("items.0.qty"), z = by.get(`items.${last}.qty`);
  if (last < 2 || !a || !z || z.y0 === a.y0) return boxes;
  const out = [...boxes];
  for (let i = 1; i < last; i++) {
    const q = by.get(`items.${i}.qty`);
    if (!q) continue;
    const t = (q.y0 + q.y1 - a.y0 - a.y1) / (z.y0 + z.y1 - a.y0 - a.y1);
    for (const f of FIELDS) {
      const field = `items.${i}.${f}`, p = by.get(`items.0.${f}`), r = by.get(`items.${last}.${f}`);
      if (!items[i][f] || by.has(field) || !p || !r) continue;
      const mid = (k: "x0" | "y0" | "x1" | "y1") => Math.round(p[k] + (r[k] - p[k]) * t);
      out.push({ field, x0: mid("x0"), y0: mid("y0"), x1: mid("x1"), y1: mid("y1") });
    }
  }
  return out;
}
