import { NextResponse } from "next/server";
import { runAIProviderDiagnostics } from "@/lib/openai";

export const runtime = "nodejs";
export const maxDuration = 60;

export const dynamic = "force-dynamic";

export async function GET() {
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
