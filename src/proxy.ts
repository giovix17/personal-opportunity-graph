import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyAuthToken } from "@/lib/auth";

const READ_ONLY_DEPLOY_CONTEXTS = new Set(["deploy-preview", "branch-deploy"]);
const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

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

  // Deploy Previews and branch deploys may share the single production Neon
  // database. Keep authenticated browsing available, but block application
  // mutations so a preview cannot change personal workspace data.
  const deployContext = process.env.CONTEXT;
  if (READ_ONLY_DEPLOY_CONTEXTS.has(deployContext ?? "") && !SAFE_HTTP_METHODS.has(request.method)) {
    return NextResponse.json(
      { error: "Questa anteprima è in sola lettura. Le modifiche sono disabilitate." },
      {
        status: 405,
        headers: {
          Allow: "GET, HEAD, OPTIONS",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json).*)"],
};
