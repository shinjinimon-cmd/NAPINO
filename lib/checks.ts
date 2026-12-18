import type { Invoice } from "./schema";

const num = (s: string) => (s.trim() ? Number(s.replace(/[^0-9.-]/g, "")) : NaN);
const off = (a: number, b: number, tol: number) => !isNaN(a) && !isNaN(b) && Math.abs(a - b) > tol;

/** Arithmetic cross-checks so a misread digit gets noticed before saving. */
export function checkInvoice(d: Invoice): string[] {
  const w: string[] = [];
  d.items.forEach((it, i) => {
    if (off(num(it.qty) * num(it.rate), num(it.amount), 1)) w.push(`Item ${i + 1}: qty × rate ≠ amount`);
  });
  const sum = d.items.reduce((s, it) => s + num(it.amount), 0);
  if (d.items.length && off(sum, num(d.taxable_value), 1)) w.push("Item amounts don't add up to the taxable value");
  const tax = (num(d.cgst) || 0) + (num(d.sgst) || 0) + (num(d.igst) || 0);
  if (off(tax, num(d.total_tax), 1)) w.push("CGST + SGST + IGST ≠ total GST");
  if (off(num(d.taxable_value) + num(d.total_tax), num(d.invoice_total), 2)) w.push("Taxable value + GST ≠ invoice total");
  if (!d.invoice_no.trim()) w.push("Invoice number is missing");
  return w;
}
