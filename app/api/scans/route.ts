import { connection } from "next/server";
import { db, BUCKET } from "@/lib/db";
import { Invoice, OLD_PAGE_DEFAULTS } from "@/lib/schema";

export async function GET() {
  await connection();
  const { data, error } = await db()
    .from("scans")
    .select("id, created_at, data, copied, done, deleted_at, delete_reason")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  // The lists never use the photo highlight boxes: don't send them every 5 seconds.
  return Response.json(data.map((r) => ({ ...r, data: { ...r.data, boxes: undefined } })));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = Invoice.safeParse({ ...OLD_PAGE_DEFAULTS, ...body.data });
  if (!parsed.success) return Response.json({ error: "Invalid data" }, { status: 400 });

  const sb = db();
  let image_path: string | null = null;
  const m = /^data:image\/jpeg;base64,(.+)$/.exec(body.image ?? "");
  if (m) {
    image_path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.jpg`;
    const up = await sb.storage.from(BUCKET).upload(image_path, Buffer.from(m[1], "base64"), { contentType: "image/jpeg" });
    if (up.error) return Response.json({ error: `Photo upload failed: ${up.error.message}` }, { status: 500 });
  }

  const { data, error } = await sb.from("scans").insert({ image_path, data: parsed.data }).select("id").single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}
