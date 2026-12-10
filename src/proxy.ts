import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyAuthToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/login" || pathname.startsWith("/login/") || pathname === "/api/auth") {
    return NextResponse.next();
  }

  const secret = process.env.APP_SECRET;
  if (!secret) {
    return new NextResponse("Autenticazione non configurata sul server.", { status: 503 });
  }

  const authCookie = request.cookies.get("pog_auth")?.value;
  if (!(await verifyAuthToken(authCookie, secret))) {
    const loginUrl = new URL("/login", request.url);
    const requestedPath = `${pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set("next", requestedPath);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json).*)"],
};
