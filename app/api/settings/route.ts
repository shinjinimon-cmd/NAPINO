import { connection } from "next/server";
import { db } from "@/lib/db";
import { DEFAULTS, SETTINGS } from "@/lib/settings";

export async function GET() {
  await connection();
  const { data, error } = await db().from("settings").select("key, value");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const saved = Object.fromEntries(data.filter((r) => r.key in SETTINGS).map((r) => [r.key, r.value === true]));
  return Response.json({ ...DEFAULTS, ...saved });
}

export async function PUT(req: Request) {
  const { key, value } = await req.json().catch(() => ({}));
  if (!(key in SETTINGS) || typeof value !== "boolean") return Response.json({ error: "Invalid setting" }, { status: 400 });
  const { error } = await db().from("settings").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
