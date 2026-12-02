import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const inputSchema = z.object({
  text: z.string().trim().max(12000).default(""),
  imageBase64: z.string().max(7_000_000).nullable().optional(),
});
const resultSchema = z.object({
  items: z.array(z.object({
    type: z.enum(["INTEREST", "SKILL", "KNOWLEDGE", "PROBLEM", "PROJECT", "GOAL", "CURIOSITY"]),
    label: z.string().trim().min(2).max(160),
    description: z.string().trim().max(600).default(""),
    reasoning: z.string().trim().max(300).default(""),
    confidence: z.enum(["HYPOTHESIS", "DECLARED"]).default("HYPOTHESIS"),
  })).max(10),
});

export async function POST(req: Request) {
  try {
    const input = inputSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Testo o immagine non validi o troppo grandi." }, { status: 400 });
    const { text, imageBase64 } = input.data;
    if (!text && !imageBase64) return NextResponse.json({ items: [] });
    if (imageBase64 && !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imageBase64)) {
      return NextResponse.json({ error: "Formato immagine non supportato. Usa PNG, JPG o WEBP." }, { status: 400 });
    }

    const content: any[] = [{
      type: "text",
      text: `Analizza l'input ed estrai massimo 10 elementi stabili e riutilizzabili per un grafo personale: interessi, competenze, conoscenze, problemi, progetti, obiettivi o curiosità. Evita dettagli temporanei, duplicati e inferenze non supportate. Distingui ciò che l'utente dichiara da ciò che è solo ipotizzato. Rispondi SOLO JSON: {"items":[{"type":"INTEREST","label":"...","description":"...","reasoning":"...","confidence":"HYPOTHESIS"}]}. Testo: ${text || "Nessun testo"}`,
    }];
    if (imageBase64) content.push({ type: "image_url", image_url: { url: imageBase64 } });

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content }],
    }));
    const parsed = resultSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!parsed.success) throw new Error("L'AI ha restituito elementi non validi.");

    const existing = await db.graphNode.findMany({ select: { label: true } });
    const labels = new Set(existing.map(n => n.label.trim().toLowerCase()));
    const seen = new Set<string>();
    const items = parsed.data.items.filter(item => {
      const key = item.label.toLowerCase();
      if (labels.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return NextResponse.json({ items, skippedDuplicates: parsed.data.items.length - items.length });
  } catch (error) {
    console.error("Capture analysis failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare il contenuto. Riprova tra poco." }, { status: 500 });
  }
}
