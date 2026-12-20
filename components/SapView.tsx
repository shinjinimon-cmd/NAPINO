"use client";

import type { ReactNode } from "react";
import type { Invoice } from "@/lib/schema";
import { CheckIcon } from "@/components/ui";

type Props = {
  data: Invoice;
  copied: string[];
  flash: string;
  onCopy: (key: string, value: string) => void;
  /** Pointer is over a field: the photo panel highlights where it is printed. */
  onHover?: (key: string) => void;
};

/**
 * Mirror of SAP "Gate Entry against PO": same sections, same field positions, so staff can
 * look at the same spot on both screens. Click a box to copy it; copied boxes turn green.
 * Fields SAP fills itself (Created on, Time, User…) are shown greyed and can't be copied.
 */
export function SapView({ data, copied, flash, onCopy, onHover }: Props) {
  const v = (k: keyof Invoice) => (typeof data[k] === "string" ? (data[k] as string) : "") ?? "";

  const Box = ({ k, value, req, auto, w = "w-full", mono }: { k?: string; value?: string; req?: boolean; auto?: string; w?: string; mono?: boolean }) => {
    const val = value ?? "";
    const isCopied = !!k && copied.includes(k);
    const isFlash = !!k && flash === k;
    return (
      <div className={`flex min-w-0 items-center gap-1 ${w}`}>
        <span className={`grid size-3.5 shrink-0 place-items-center rounded-[2px] border text-[9px] leading-none ${req ? "border-[#5b7798] text-[#2b4a6b]" : "border-transparent"}`}>
          {req ? "✓" : ""}
        </span>
        {auto !== undefined ? (
          <span className="h-[26px] min-w-0 flex-1 truncate rounded-[2px] border border-[#c3d0de] bg-[#eef2f6] px-1.5 font-mono text-[12px] leading-[24px] text-[#8193a8]" title="Filled by SAP">
            {auto}
          </span>
        ) : (
          <button
            key={`${k}-${isFlash}`}
            disabled={!val}
            onClick={() => k && onCopy(k, val)}
            onMouseEnter={() => k && onHover?.(k)}
            title={val ? `Click to copy: ${val}` : "Not on the document"}
            className={`group relative flex h-[26px] min-w-0 flex-1 items-center gap-1 rounded-[2px] border px-1.5 text-left text-[13px] leading-none transition ${
              mono !== false ? "font-mono" : ""
            } ${
              !val
                ? "cursor-default border-[#c3d0de] bg-white/60 text-[#a3b1c2]"
                : isCopied
                  ? "border-ok bg-ok-soft font-semibold text-ok"
                  : "border-[#d9a400] bg-todo text-[#14263b] hover:bg-[#ffe88a] hover:shadow-[0_0_0_2px_rgba(248,203,70,0.55)]"
            } ${isFlash ? "animate-pop" : ""}`}
          >
            <span className="min-w-0 flex-1 truncate">{val || "—"}</span>
            {val && (
              <span className={`shrink-0 text-[10px] font-sans font-bold ${isCopied || isFlash ? "text-ok" : "hidden text-[#9a7400] group-hover:inline"}`}>
                {isFlash ? "Copied!" : isCopied ? <CheckIcon width={12} height={12} strokeWidth={3.5} /> : "COPY"}
              </span>
            )}
          </button>
        )}
      </div>
    );
  };

  const Row = ({ label, children, lw = "w-[120px]" }: { label: string; children: ReactNode; lw?: string }) => (
    <div className="flex min-h-[30px] items-center gap-2">
      <span className={`${lw} shrink-0 truncate text-[13px] text-[#2b3f55]`}>{label}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
    </div>
  );

  const Check = ({ label, on }: { label: string; on?: boolean }) => (
    <span className="flex items-center gap-1.5 text-[13px] text-[#2b3f55]">
      <span className={`grid size-3.5 place-items-center rounded-[2px] border border-[#5b7798] bg-white text-[10px] leading-none ${on ? "text-[#2b4a6b]" : ""}`}>{on ? "✓" : ""}</span>
      {label}
    </span>
  );

  const SapBtn = ({ children }: { children: ReactNode }) => (
    <span className="shrink-0 cursor-default rounded-[2px] border border-[#b8a46a] bg-gradient-to-b from-[#fdf3d0] to-[#f0dc9c] px-2.5 py-[3px] text-[12px] text-[#3a3320]" title="SAP button: use it in SAP">
      {children}
    </span>
  );

  const now = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  const today = `${p2(now.getDate())}.${p2(now.getMonth() + 1)}.${now.getFullYear()}`;
  const time = `${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())}`;

  const Section = ({ title, children }: { title: string; children: ReactNode }) => (
    <section className="rounded-[3px] border border-[#b7c7d8] bg-[#e9eff6]">
      <h3 className="border-b border-[#b7c7d8] bg-gradient-to-b from-[#dbe5ef] to-[#cfdce9] px-2.5 py-1 text-[13px] font-semibold text-[#2b4a6b]">{title}</h3>
      <div className="p-2.5">{children}</div>
    </section>
  );

  const cell = (i: number, k: "part_no" | "description" | "hsn" | "rate" | "qty" | "amount", value: string, cls = "") => {
    const key = `items.${i}.${k}`;
    const isCopied = copied.includes(key);
    return (
      <td className={`border-r border-[#c9d5e2] p-0 ${cls}`}>
        <button
          key={`${key}-${flash === key}`}
          disabled={!value}
          onClick={() => onCopy(key, value)}
          onMouseEnter={() => onHover?.(key)}
          title={value ? `Click to copy: ${value}` : ""}
          className={`flex h-[28px] w-full items-center gap-1 px-1.5 text-left font-mono text-[12.5px] transition ${
            !value ? "cursor-default text-[#a3b1c2]" : isCopied ? "bg-ok-soft font-semibold text-ok" : "bg-todo hover:bg-[#ffe88a] hover:shadow-[inset_0_0_0_2px_rgba(217,164,0,0.8)]"
          } ${flash === key ? "animate-pop" : ""}`}
        >
          <span className="min-w-0 flex-1 truncate">{value || ""}</span>
          {value && isCopied && <CheckIcon width={11} height={11} strokeWidth={3.5} className="shrink-0" />}
        </button>
      </td>
    );
  };

  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-black/10">
      <div className="min-w-[1040px] bg-[#f2f5f9] text-[#14263b]">
        {/* SAP title bar */}
        <div className="flex items-center gap-3 border-b border-[#b7c7d8] bg-gradient-to-b from-[#f4f7fb] to-[#dfe7f0] px-4 py-2.5">
          <span className="text-[19px] font-bold italic tracking-tight text-[#3a5776]">Gate Entry against PO</span>
          <span className="ml-auto rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#5b7798] ring-1 ring-[#c3d0de]">
            Yellow = not copied yet · Green = copied
          </span>
        </div>

        <div className="space-y-2.5 p-3">
          <Section title="Gate Entry Header Details">
            {/* Block A */}
            <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_minmax(0,0.8fr)] gap-x-5">
              <div>
                <Row label="Created on"><Box auto={today} w="w-32" /></Row>
                <Row label="Gate Entry Number"><Box auto="" w="w-36" /></Row>
                <Row label="Plant"><Box auto="your plant" req w="w-28" /></Row>
                <Row label="Vendor"><Box k="supplier_name" value={v("supplier_name")} req mono={false} /></Row>
                <Row label="Vendor Address"><Box auto="from vendor master" /></Row>
                <Row label="Vendor Tax Number"><Box auto="from vendor master" /></Row>
              </div>
              <div>
                <Row label="Time" lw="w-[48px]"><Box auto={time} w="w-28" /></Row>
              </div>
              <div>
                <Row label="Vehicle number"><Box k="vehicle_no" value={v("vehicle_no")} /></Row>
                <Row label="Transporter"><Box k="transporter" value={v("transporter") || v("transport_mode")} req mono={false} /></Row>
                <Row label="License No."><Box auto="driver's licence" /><SapBtn>⊕</SapBtn></Row>
                <Row label="E-Way Bill No."><Box k="eway_bill_no" value={v("eway_bill_no")} req /></Row>
              </div>
              <div>
                <Row label="LR NO" lw="w-[62px]"><Box k="lr_no" value={v("lr_no")} /></Row>
                <Row label="LR DATE" lw="w-[62px]"><Box k="lr_date" value={v("lr_date")} /></Row>
              </div>
            </div>

            <div className="my-2 border-t border-dashed border-[#c3d0de]" />

            {/* Block B */}
            <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_minmax(0,0.8fr)] gap-x-5">
              <div>
                <Row label="Bill /Challan No"><Box k="invoice_no" value={v("invoice_no")} req /></Row>
                <Row label="Bill/Challan date"><Box k="invoice_date" value={v("invoice_date")} req w="w-40" /></Row>
                <Row label="User"><Box auto="your SAP user" w="w-40" /></Row>
                <Row label="Invoice Details"><Box auto="" /></Row>
                <Row label="Total Basic Value"><Box k="taxable_value" value={v("taxable_value")} req w="w-44" /></Row>
              </div>
              <div className="flex flex-col justify-between">
                <div className="grid grid-cols-2 gap-y-2 pt-1.5">
                  <Check label="RC" /><Check label="Pollution" /><Check label="Insurance" /><Check label="Driving License" />
                </div>
                <Row label="Total Tax Value" lw="w-[98px]"><Box k="total_tax" value={v("total_tax")} req /></Row>
              </div>
              <div className="flex flex-col justify-between">
                <div className="rounded-[3px] border border-[#b7c7d8] bg-white/50 p-2">
                  <div className="mb-1.5 text-[12px] font-semibold text-[#2b4a6b]">List Of Doc&apos;s</div>
                  <div className="grid grid-cols-3 gap-y-1.5">
                    <Check label="Delv.Challan" /><Check label="Vendor Inv." on /><Check label="Excise Inv." /><Check label="Others" />
                    <span className="col-span-2 h-[22px] rounded-[2px] border border-[#c3d0de] bg-[#eef2f6]" title="Only if Others is ticked" />
                  </div>
                </div>
                <Row label="Total Gross value"><Box k="invoice_total" value={v("invoice_total")} req /></Row>
              </div>
              <div>
                <div className="rounded-[3px] border border-[#b7c7d8] bg-white/50 p-2 text-[12px]">
                  <div className="font-semibold text-[#2b4a6b]">Gate Exit</div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[#2b3f55]">
                    <span className="flex gap-[2px]">
                      <span className="size-2.5 rounded-full bg-[#d0312d] ring-1 ring-[#8a1f1c]" />
                      <span className="size-2.5 rounded-full bg-[#e6e9ee] ring-1 ring-[#8193a8]" />
                      <span className="size-2.5 rounded-full bg-[#e6e9ee] ring-1 ring-[#8193a8]" />
                    </span>
                    Gate Exit Not Yet Done
                  </div>
                </div>
                <div className="mt-2 space-y-1 text-[11px] text-[#5b7798]">
                  <div>CGST <span className="font-mono text-[#14263b]">{v("cgst") || "—"}</span> · SGST <span className="font-mono text-[#14263b]">{v("sgst") || "—"}</span></div>
                  {v("igst") && v("igst") !== "0" && <div>IGST <span className="font-mono text-[#14263b]">{v("igst")}</span></div>}
                </div>
                <div className="mt-2 flex justify-end"><SapBtn>Scan BarCode</SapBtn></div>
              </div>
            </div>
          </Section>

          <Section title="Item Details">
            <div className="flex items-center gap-6">
              <Row label="Purchase Order No"><Box k="po_no" value={v("po_no")} w="w-44" /></Row>
              <span className="flex items-center gap-2 text-[13px] text-[#2b3f55]">
                Type <span className="rounded-[2px] border border-[#c3d0de] bg-[#eef2f6] px-2 py-0.5 font-mono text-[12px]">With Purchase Order</span>
              </span>
              <span className="ml-auto flex items-center gap-1.5">
                <span className="h-[22px] w-24 rounded-[2px] border border-[#c3d0de] bg-[#eef2f6]" /><SapBtn>SEARCH</SapBtn>
                <span className="h-[22px] w-24 rounded-[2px] border border-[#c3d0de] bg-[#eef2f6]" /><SapBtn>SEARCH</SapBtn>
              </span>
              {v("po_date") && <span className="text-[12px] text-[#5b7798]">PO date <span className="font-mono text-[#14263b]">{v("po_date")}</span></span>}
            </div>

            <table className="mt-2 w-full table-fixed border-collapse overflow-hidden rounded-[3px] border border-[#b7c7d8] bg-white text-[12.5px]">
              <colgroup>
                <col className="w-[44px]" /><col className="w-[150px]" /><col /><col className="w-[92px]" />
                <col className="w-[112px]" /><col className="w-[44px]" /><col className="w-[84px]" /><col className="w-[90px]" />
                <col className="w-[70px]" /><col className="w-[72px]" /><col className="w-[96px]" />
              </colgroup>
              <thead>
                <tr className="bg-gradient-to-b from-[#e4ebf3] to-[#d4dfeb] text-left text-[12px] font-semibold text-[#2b3f55]">
                  {["Item", "Material", "Description", "HSN Code", "Purchase Orde...", "Item", "PO Rate", "Info Rate (wef to In...", "Open Qty"].map((h, j) => (
                    <th key={j} className="truncate border-r border-[#c9d5e2] px-1.5 py-1.5 font-semibold" title={h}>{h}</th>
                  ))}
                  {/* ponytail: beyond the columns visible in the SAP photo; kept so staff can check qty and amount */}
                  {["Qty (bill)", "Amount (bill)"].map((h) => (
                    <th key={h} className="truncate border-r border-[#c9d5e2] bg-[#dfe5ec] px-1.5 py-1.5 font-semibold italic text-[#5b6b7d]" title="From the bill, for checking">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((it, i) => (
                  <tr key={i} className="border-t border-[#dbe3ec]">
                    <td className="border-r border-[#c9d5e2] px-1.5 font-mono text-[#8193a8]">{(i + 1) * 10}</td>
                    {cell(i, "part_no", it.part_no)}
                    {cell(i, "description", it.description)}
                    {cell(i, "hsn", it.hsn)}
                    <td className="border-r border-[#c9d5e2] p-0">
                      <button
                        disabled={!v("po_no")}
                        onClick={() => onCopy("po_no", v("po_no"))}
                        onMouseEnter={() => onHover?.("po_no")}
                        className={`flex h-[28px] w-full items-center px-1.5 text-left font-mono transition ${copied.includes("po_no") ? "bg-ok-soft font-semibold text-ok" : v("po_no") ? "bg-todo hover:bg-[#ffe88a]" : ""}`}
                      >
                        {v("po_no")}
                      </button>
                    </td>
                    <td className="border-r border-[#c9d5e2] bg-[#eef2f6] px-1.5 font-mono text-[11px] text-[#8193a8]" title="PO line: SAP fills">SAP</td>
                    {cell(i, "rate", it.rate)}
                    <td className="border-r border-[#c9d5e2] bg-[#eef2f6] px-1.5 font-mono text-[11px] text-[#8193a8]" title="SAP fills">SAP</td>
                    <td className="border-r border-[#c9d5e2] bg-[#eef2f6] px-1.5 font-mono text-[11px] text-[#8193a8]" title="SAP fills">SAP</td>
                    {cell(i, "qty", it.qty)}
                    {cell(i, "amount", it.amount)}
                  </tr>
                ))}
                {Array.from({ length: Math.max(0, 3 - data.items.length) }, (_, i) => (
                  <tr key={`empty-${i}`} className="h-[28px] border-t border-[#dbe3ec]">
                    {Array.from({ length: 11 }, (_, j) => <td key={j} className="border-r border-[#c9d5e2]" />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </div>
      </div>
    </div>
  );
}
