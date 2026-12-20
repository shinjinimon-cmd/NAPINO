// Run: node --test lib/checks.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvoice } from "./checks.ts";
import { rotateBoxes } from "./rotate.ts";
import { sheetRows } from "./sheet.ts";
import { fillRows } from "./rows.ts";
import * as XLSX from "xlsx";

const ape = {
  supplier_name: "Anil Plastics & Enterprises", invoice_no: "APE/U2/262707543", invoice_date: "16-12-2026",
  eway_bill_no: "272350871276", po_no: "1433500005", po_date: "", transport_mode: "By Road", transporter: "KALIKA", vehicle_no: "MH16CC3163", lr_no: "", lr_date: "",
  items: [{ part_no: "A72SW01627", description: "M132 FG BACK COVER", hsn: "39261099", qty: "8000", rate: "3.3", amount: "26400.00" }],
  taxable_value: "26400.00", cgst: "2376.00", sgst: "2376.00", igst: "0", total_tax: "4752.00", invoice_total: "31152.00", boxes: [],
};

test("a correct invoice has no warnings", () => assert.deepEqual(checkInvoice(ape), []));
test("a misread total is flagged", () => assert.equal(checkInvoice({ ...ape, invoice_total: "31752.00" }).length, 1));
test("a misread quantity is flagged", () =>
  assert.equal(checkInvoice({ ...ape, items: [{ ...ape.items[0], qty: "6000" }] }).length, 1));

test("boxes turn with the photo", () => {
  const b = [{ field: "po_no", x0: 100, y0: 200, x1: 300, y1: 250 }];
  // Top-left area, turned right, ends up on the right side.
  assert.deepEqual(rotateBoxes(b, 1), [{ field: "po_no", x0: 750, y0: 100, x1: 800, y1: 300 }]);
  assert.deepEqual(rotateBoxes(b, 4), b);
  assert.deepEqual(rotateBoxes(rotateBoxes(b, 1), -1), b);
});

test("excel cells keep long numbers, Indian dates and amounts", () => {
  const ws = XLSX.utils.aoa_to_sheet([["E-Way", 272350871276], [], ["Date"], ["Total", 31152], ["Rate", 3.3]]);
  ws.B3 = { t: "n", v: 46337, z: "m/d/yy", w: "11/11/26" };
  ws.B4.z = "#,##0.00"; ws.B4.w = "31,152.00";
  assert.deepEqual(sheetRows(XLSX, ws), [["E-Way", "272350871276"], ["Date", XLSX.SSF.format("dd-mm-yyyy", 46337)], ["Total", "31,152.00"], ["Rate", "3.3"]]);
});

test("long invoices: middle rows get marks from the first and last row", () => {
  const it = ape.items[0], b = (field: string, x0: number, y0: number) => ({ field, x0, y0, x1: x0 + 50, y1: y0 + 10 });
  const out = fillRows([b("items.0.qty", 500, 100), b("items.0.rate", 600, 104), b("items.1.qty", 510, 200), b("items.2.qty", 520, 300), b("items.2.rate", 620, 304)], [it, it, it]);
  assert.deepEqual(out.at(-1), b("items.1.rate", 610, 204));
  assert.equal(out.length, 6);
});
