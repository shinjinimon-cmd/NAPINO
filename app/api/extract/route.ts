import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { Invoice } from "@/lib/schema";

export const maxDuration = 60;

/** The key as pasted into Vercel, minus common paste mistakes: spaces/newlines, quotes, a leading "OPENAI_API_KEY=" or "Bearer ". */
function openaiKey() {
  return (process.env.OPENAI_API_KEY ?? "")
    .trim()
    .replace(/^OPENAI_API_KEY\s*=\s*/i, "")
    .replace(/^Bearer\s+/i, "")
    .replace(/^["']|["']$/g, "")
    .trim();
}

/** Open /api/extract in the browser (after login) to check the server's key. Never shows the key. */
export async function GET() {
  const key = openaiKey();
  if (!key) return Response.json({ ok: false, problem: "OPENAI_API_KEY is not set on the server. Add it in Vercel, then Redeploy." });
  const r = await fetch("https://api.openai.com/v1/models/gpt-5.5", { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
  const info = { key_length: key.length, starts_with_sk: key.startsWith("sk-"), openai_status: r?.status ?? "no connection" };
  if (r?.ok) return Response.json({ ok: true, ...info });
  const problem =
    r?.status === 401 ? "OpenAI rejected this key. Paste the key again in Vercel (no quotes or spaces), then Redeploy."
    : r?.status === 404 ? "The key works but this OpenAI project has no access to gpt-5.5."
    : r?.status === 429 ? "Key works but the OpenAI account is out of credit or rate-limited."
    : "Couldn't reach OpenAI.";
  return Response.json({ ok: false, problem, ...info });
}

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
- transporter: the transport company / carrier name (labels: Transport Name, Transporter, Carrier), e.g. "KALIKA". Not the mode.
- vehicle_no: vehicle registration number only, without spaces, e.g. "MH16CC3163" (labels: Vehicle No, Vehicle No/L.R. Details).
- lr_no: LR / GR / docket / consignment note number (labels: LR No, GR No, Docket No). Not the vehicle number. "" if NA.
- lr_date: LR date in DD-MM-YYYY, "" if not printed.
- items: one entry per line item. part_no is the item/part code (e.g. "A72SW01627"; keep a supplier prefix if printed joined, e.g. "501460001-A72SW01596"). description is the item name. qty is the quantity number only.
- cgst / sgst / igst: tax AMOUNTS (not rates). igst "0" if IGST is shown as zero.
- total_tax: total GST amount. invoice_total: final grand total payable.
- boxes: for every non-empty field you extracted, one box around where its value is printed on the photo
  (the value itself, not its label). field = the field name, or "items.<index>.<name>" for item fields, e.g. "items.0.qty".
  Coordinates are in PIXELS of the image (its size is given with the image): x0,y0 = top-left, x1,y1 = bottom-right. Be precise and tight.
Read each digit carefully; this data goes into accounts.`;

/** Width/height from a JPEG (SOF marker) or PNG (IHDR) header, so box coordinates can be asked for in real pixels. */
function imageSize(b: Buffer): { w: number; h: number } | null {
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  let i = 2;
  while (i + 9 < b.length && b[i] === 0xff) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

export async function POST(req: Request) {
  const { image } = await req.json().catch(() => ({}));
  if (!/^data:image\/(?:jpeg|png|webp);base64,/.test(image ?? "")) {
    return Response.json({ error: "Please send a photo." }, { status: 400 });
  }

  const size = (() => { try { return imageSize(Buffer.from(image.split(",")[1], "base64")); } catch { return null; } })();

  try {
    // Created per request so the build doesn't need the key.
    const res = await new OpenAI({ apiKey: openaiKey() || undefined }).responses.parse({
      model: "gpt-5.5",
      instructions: PROMPT,
      // Tested on real invoices: same fields as default reasoning, ~2.3x faster, ~60% fewer tokens.
      reasoning: { effort: "low" },
      input: [
        {
          role: "user",
          content: [
            { type: "input_image", image_url: image, detail: "high" },
            { type: "input_text", text: size ? `This image is ${size.w}x${size.h} pixels. Extract the fields from this invoice.` : "Extract the fields from this invoice." },
          ],
        },
      ],
      text: { format: zodTextFormat(Invoice, "invoice") },
    });
    console.log(`extract: ${res.usage?.input_tokens} in (${res.usage?.input_tokens_details?.cached_tokens} cached), ${res.usage?.output_tokens} out`);
    if (!res.output_parsed) {
      return Response.json({ error: "Couldn't read this document. Try a clearer photo." }, { status: 422 });
    }
    // Store boxes as 0–1000 of the image so they scale with any display size.
    const k = (n: number, d: number) => Math.max(0, Math.min(1000, Math.round((n / d) * 1000)));
    res.output_parsed.boxes = size
      ? res.output_parsed.boxes.map((b) => ({ ...b, x0: k(b.x0, size.w), x1: k(b.x1, size.w), y0: k(b.y0, size.h), y1: k(b.y1, size.h) }))
      : [];
    return Response.json(res.output_parsed);
  } catch (e) {
    console.error(e);
    const status = e instanceof OpenAI.APIError ? e.status : undefined;
    const error =
      status === 401 ? "The OpenAI key on the server is wrong. Ask your admin to fix OPENAI_API_KEY in Vercel."
      : status === 429 ? "OpenAI limit reached or out of credit. Wait a minute or top up the OpenAI account."
      : !openaiKey() ? "OPENAI_API_KEY is missing on the server. Ask your admin to add it in Vercel."
      : status ? `AI service error (${status}). Please try again.`
      : "Something went wrong. Please try again.";
    return Response.json({ error }, { status: 502 });
  }
}
