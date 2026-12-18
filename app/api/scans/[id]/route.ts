import { db, BUCKET } from "@/lib/db";
import { Invoice, OLD_PAGE_DEFAULTS } from "@/lib/schema";

export async function GET(_: Request, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params;
  const sb = db();
  const { data, error } = await sb.from("scans").select("*").eq("id", id).maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: "Not found" }, { status: 404 });
  const image_url = data.image_path
    ? (await sb.storage.from(BUCKET).createSignedUrl(data.image_path, 3600)).data?.signedUrl ?? null
    : null;
  return Response.json({ ...data, image_url });
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (Array.isArray(body.copied) && body.copied.every((k: unknown) => typeof k === "string")) patch.copied = body.copied;
  if (typeof body.done === "boolean") patch.done = body.done;
  // { delete: "reason" } soft-deletes; { delete: null } restores.
  if (body.delete === null) Object.assign(patch, { deleted_at: null, delete_reason: null });
  else if (body.delete !== undefined) {
    const reason = typeof body.delete === "string" ? body.delete.trim().slice(0, 300) : "";
    if (reason.length < 3) return Response.json({ error: "Please give a reason" }, { status: 400 });
    Object.assign(patch, { deleted_at: new Date().toISOString(), delete_reason: reason });
  }
  if (body.data !== undefined) {
    const parsed = Invoice.safeParse({ ...OLD_PAGE_DEFAULTS, ...body.data });
    if (!parsed.success) return Response.json({ error: "Invalid data" }, { status: 400 });
    patch.data = parsed.data;
  }
  if (!Object.keys(patch).length) return Response.json({ error: "Nothing to update" }, { status: 400 });
  const { error } = await db().from("scans").update(patch).eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
