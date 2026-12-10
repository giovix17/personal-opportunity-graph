import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const updateSchema = z.object({ enabled: z.boolean() });
const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const preference = await db.privacyPreference.findUnique({
      where: { id: "global" },
      select: { externalAIEnabled: true, updatedAt: true },
    });
    return NextResponse.json({ enabled: preference?.externalAIEnabled === true, updatedAt: preference?.updatedAt ?? null }, { headers: noStore });
  } catch {
    return NextResponse.json({ enabled: false, error: "Preferenze privacy non disponibili." }, { status: 503, headers: noStore });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Impostazione privacy non valida." }, { status: 400, headers: noStore });
    const preference = await db.privacyPreference.upsert({
      where: { id: "global" },
      create: { id: "global", externalAIEnabled: parsed.data.enabled },
      update: { externalAIEnabled: parsed.data.enabled },
      select: { externalAIEnabled: true, updatedAt: true },
    });
    return NextResponse.json({ enabled: preference.externalAIEnabled, updatedAt: preference.updatedAt }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Non è stato possibile salvare la preferenza privacy." }, { status: 503, headers: noStore });
  }
}
