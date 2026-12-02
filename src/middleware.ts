import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // Se la richiesta è per la pagina di login o l'API di auth, lasciala passare
  if (request.nextUrl.pathname.startsWith("/login") || request.nextUrl.pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Controlla il cookie di autenticazione
  const authCookie = request.cookies.get("pog_auth")?.value;
  const secret = process.env.APP_SECRET || "default-password";

  if (authCookie !== secret) {
    // Se non è autenticato, reindirizza al login
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

// Applica il middleware a tutte le rotte tranne file statici e immagini
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json).*)"],
};