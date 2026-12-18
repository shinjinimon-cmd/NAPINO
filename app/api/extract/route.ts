import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { Invoice } from "@/lib/schema";

export const maxDuration = 60;

const PROMPT = `You read Indian GST tax invoices / delivery challans photographed on a phone and extract fields for data entry.
The buyer is NAPINO AUTO & ELECTRONICS LIMITED. The supplier is the company that issued the invoice (never Napino).

Rules:
- Copy values exactly as printed. Never guess: if a field is absent, blank, or printed as "NA", return "".
- Ignore handwriting, pen marks, circles and ticks drawn on the paper; they are not part of the document.
- Numbers: digits and a decimal point only. No commas, no ₹, no units. Example: "31,152.00" -> "31152.00".
- Dates: DD-MM-YYYY. Example: "15-Dec-2026" or "16/12/2026" -> "15-12-2026" / "16-12-2026".
- invoice_no: the full invoice number including any prefix, e.g. "APE/U2/262707543".
- po_no: the buyer's purchase order number (labels: PO No, Cust PO No, Order No). Number only, drop any schedule text such as "DEC SCH-2026".
- po_date: the PO date if printed, else "".
- transport_mode: e.g. "By Road" or "By Road - Hand Delivery" (labels: Mode of Transport, Despatched Through).
- vehicle_no: vehicle registration or LR number, without spaces, e.g. "MH16CC3163".
- items: one entry per line item. part_no is the item/part code (e.g. "A72SW01627"; keep a supplier prefix if printed joined, e.g. "501460001-A72SW01596"). description is the item name. qty is the quantity number only.
- cgst / sgst / igst: tax AMOUNTS (not rates). igst "0" if IGST is shown as zero.
- total_tax: total GST amount. invoice_total: final grand total payable.
Read each digit carefully; this data goes into accounts.`;

export async function POST(req: Request) {
  const { image } = await req.json().catch(() => ({}));
  if (!/^data:image\/(?:jpeg|png|webp);base64,/.test(image ?? "")) {
    return Response.json({ error: "Please send a photo." }, { status: 400 });
  }

  try {
    // Created per request so the build doesn't need the key.
    const res = await new OpenAI().responses.parse({
      model: "gpt-5.5",
      instructions: PROMPT,
      input: [
        {
          role: "user",
          content: [
            { type: "input_image", image_url: image, detail: "high" },
            { type: "input_text", text: "Extract the fields from this invoice." },
          ],
        },
      ],
      text: { format: zodTextFormat(Invoice, "invoice") },
    });
    if (!res.output_parsed) {
      return Response.json({ error: "Couldn't read this document. Try a clearer photo." }, { status: 422 });
    }
    return Response.json(res.output_parsed);
  } catch (e) {
    console.error(e);
    const msg = e instanceof OpenAI.APIError ? `AI service error (${e.status})` : "Something went wrong";
    return Response.json({ error: `${msg}. Please try again.` }, { status: 502 });
  }
}
