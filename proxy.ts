import { NextResponse, type NextRequest } from "next/server";

// ponytail: one shared team passcode in an httpOnly cookie; switch to Supabase Auth if you need per-user logins.
export function proxy(req: NextRequest) {
  const pass = process.env.APP_PASSCODE;
  if (pass && req.cookies.get("gate")?.value === pass) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return Response.json({ error: "Locked" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!login|api/login|_next/|icon|apple-icon|manifest.webmanifest|favicon.ico).*)"],
};
