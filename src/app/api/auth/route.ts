import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAuthToken } from "@/lib/auth";

export async function POST(req: Request) {
  const secret = process.env.APP_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Autenticazione non configurata sul server." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const body = await req.json();
    const password = typeof body?.password === "string" ? body.password : "";

    const submitted = Buffer.from(password, "utf8");
    const expected = Buffer.from(secret, "utf8");
    const passwordMatches = submitted.length === expected.length && timingSafeEqual(submitted, expected);
    if (!passwordMatches) {
      return NextResponse.json({ error: "Password errata" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }

    const token = await createAuthToken(secret);
    const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set("pog_auth", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 60 * 60 * 24 * 30,
      path: "/"
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Richiesta di accesso non valida." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
