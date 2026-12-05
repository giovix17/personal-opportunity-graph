import { NextResponse } from "next/server";
import { getAIProviderConfiguration, runAIProviderDiagnostics } from "@/lib/openai";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

// A normal health check must never consume provider quota. It reports configuration only.
export async function GET() {
  return NextResponse.json(
    { ...getAIProviderConfiguration(), diagnostics: "manual" },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

// Actual network probes run only after an explicit authenticated POST.
export async function POST() {
  try {
    const diagnostics = await runAIProviderDiagnostics();
    return NextResponse.json(diagnostics, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("AI provider diagnostics failed:", error);
    return NextResponse.json(
      { error: "Non è stato possibile completare la verifica dei provider AI." },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
