import { NextResponse } from "next/server";
import { db } from "@/lib/db";

type ImportSection = {
  title?: string;
  content?: string;
  order?: number;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sections = body?.sections;

    if (!Array.isArray(sections) || sections.length === 0 || sections.length > 50) {
      return NextResponse.json(
        { error: "Invia un elenco di sezioni valido (da 1 a 50)." },
        { status: 400 }
      );
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (let index = 0; index < sections.length; index++) {
      const item = sections[index] as ImportSection;
      const title = typeof item.title === "string" ? item.title.trim() : "";
      const content = typeof item.content === "string" ? item.content : "";

      if (!title || title.length > 200 || content.length > 150000) {
        return NextResponse.json(
          { error: `Sezione non valida alla posizione ${index + 1}.` },
          { status: 400 }
        );
      }

      const existing = await db.thesisSection.findFirst({
        where: { title },
        orderBy: { createdAt: "asc" }
      });

      if (!existing) {
        await db.thesisSection.create({
          data: {
            title,
            content,
            order: Number.isInteger(item.order) ? item.order! : index
          }
        });
        created++;
      } else if (body.overwrite === true) {
        await db.thesisSection.update({
          where: { id: existing.id },
          data: { content }
        });
        updated++;
      } else {
        skipped++;
      }
    }

    return NextResponse.json({ success: true, created, updated, skipped });
  } catch {
    return NextResponse.json(
      { error: "Errore durante l'importazione della tesi." },
      { status: 500 }
    );
  }
}
