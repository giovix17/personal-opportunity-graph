import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { password } = await req.json();
  const secret = process.env.APP_SECRET || "default-password";

  if (password === secret) {
    const response = NextResponse.json({ success: true });
    // Imposta un cookie HttpOnly sicuro della durata di 30 giorni
    response.cookies.set("pog_auth", secret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/"
    });
    return response;
  }
  return NextResponse.json({ error: "Password errata" }, { status: 401 });
}