import type * as X from "xlsx";

/** Cell as staff would read it. Fixes 12-digit numbers shown as 2.7E+11 and dates shown US-style. */
function cellText(XLSX: typeof X, c: X.CellObject | undefined): string {
  if (!c || c.t === "z" || c.t === "e") return "";
  if (c.t === "n" && typeof c.v === "number") {
    const fmt = String(c.z ?? "General");
    if (XLSX.SSF.is_date(fmt) && c.v >= 1) return XLSX.SSF.format("dd-mm-yyyy", c.v);
    if (fmt === "General" || /\dE[+-]\d/i.test(c.w ?? "")) return String(Number(c.v.toPrecision(15)));
  }
  return String(c.w ?? c.v ?? "").trim();
}

/** Sheet → rows of text, with fully empty rows and columns removed. */
export function sheetRows(XLSX: typeof X, ws: X.WorkSheet): string[][] {
  if (!ws?.["!ref"]) return [];
  const { s, e } = XLSX.utils.decode_range(ws["!ref"]);
  const rows = new Map<number, Map<number, string>>();
  const cols = new Set<number>();
  // Walk real cells only: some files claim a million empty rows.
  for (const ref of Object.keys(ws)) {
    if (ref[0] === "!") continue;
    const { r, c } = XLSX.utils.decode_cell(ref);
    if (r < s.r || r > e.r) continue;
    const t = cellText(XLSX, ws[ref]);
    if (!t) continue;
    if (!rows.has(r)) rows.set(r, new Map());
    rows.get(r)!.set(c, t);
    cols.add(c);
  }
  const order = [...cols].sort((a, b) => a - b);
  return [...rows.keys()].sort((a, b) => a - b).map((r) => order.map((c) => rows.get(r)!.get(c) ?? ""));
}
