export async function POST(req: Request) {
  const { code } = await req.json().catch(() => ({}));
  const pass = process.env.APP_PASSCODE;
  if (!pass || code !== pass) return Response.json({ error: "Wrong passcode" }, { status: 401 });
  const res = Response.json({ ok: true });
  res.headers.set(
    "Set-Cookie",
    `gate=${encodeURIComponent(pass)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  return res;
}
