import { z } from "zod";

// Every value is a string exactly as it should be pasted (no commas, no ₹).
export const Item = z.object({
  part_no: z.string(),
  description: z.string(),
  hsn: z.string(),
  qty: z.string(),
  rate: z.string(),
  amount: z.string(),
});

/** Where a value is printed on the photo, 0–1000 of the image width/height. field = a field key or "items.0.qty". */
export const Box = z.object({
  field: z.string(),
  x0: z.number(),
  y0: z.number(),
  x1: z.number(),
  y1: z.number(),
});
export type Box = z.infer<typeof Box>;

export const Invoice = z.object({
  supplier_name: z.string(),
  invoice_no: z.string(),
  invoice_date: z.string(),
  eway_bill_no: z.string(),
  po_no: z.string(),
  po_date: z.string(),
  transport_mode: z.string(),
  transporter: z.string(),
  vehicle_no: z.string(),
  lr_no: z.string(),
  lr_date: z.string(),
  items: z.array(Item),
  taxable_value: z.string(),
  cgst: z.string(),
  sgst: z.string(),
  igst: z.string(),
  total_tax: z.string(),
  invoice_total: z.string(),
  boxes: z.array(Box),
});

export type Invoice = z.infer<typeof Invoice>;

/** Fields added later: a phone still running an older page sends data without them. */
export const OLD_PAGE_DEFAULTS = { transporter: "", lr_no: "", lr_date: "", boxes: [] as Box[] };
export type Item = z.infer<typeof Item>;
type Head = Exclude<keyof Invoice, "items" | "boxes">;

export const GROUPS: { title: string; fields: { key: Head; label: string }[] }[] = [
  {
    title: "Invoice",
    fields: [
      { key: "supplier_name", label: "Supplier" },
      { key: "invoice_no", label: "Invoice No" },
      { key: "invoice_date", label: "Invoice Date" },
      { key: "eway_bill_no", label: "E-Way Bill No" },
    ],
  },
  {
    title: "Order & Transport",
    fields: [
      { key: "po_no", label: "PO No" },
      { key: "po_date", label: "PO Date" },
      { key: "transport_mode", label: "Mode of Transport" },
      { key: "transporter", label: "Transporter" },
      { key: "vehicle_no", label: "Vehicle No" },
      { key: "lr_no", label: "LR No" },
      { key: "lr_date", label: "LR Date" },
    ],
  },
  {
    title: "Tax & Total",
    fields: [
      { key: "taxable_value", label: "Taxable Value" },
      { key: "cgst", label: "CGST Amount" },
      { key: "sgst", label: "SGST Amount" },
      { key: "igst", label: "IGST Amount" },
      { key: "total_tax", label: "Total GST" },
      { key: "invoice_total", label: "Invoice Total" },
    ],
  },
];

export const ITEM_FIELDS: { key: keyof Item; label: string }[] = [
  { key: "part_no", label: "Part No" },
  { key: "description", label: "Description" },
  { key: "hsn", label: "HSN" },
  { key: "qty", label: "Quantity" },
  { key: "rate", label: "Rate" },
  { key: "amount", label: "Amount" },
];

export const EMPTY_ITEM: Item = { part_no: "", description: "", hsn: "", qty: "", rate: "", amount: "" };

/** Keys of every non-empty value, e.g. "invoice_no", "items.0.qty". */
export function fieldKeys(d: Invoice): string[] {
  const keys = GROUPS.flatMap((g) => g.fields.filter((f) => d[f.key]).map((f) => f.key as string));
  d.items.forEach((it, i) => ITEM_FIELDS.forEach((f) => it[f.key] && keys.push(`items.${i}.${f.key}`)));
  return keys;
}
