import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MEALS = ["pranzo", "merenda", "cena", "pre-nanna", "colazione", "altro"];
const dateTag = (date: string) => "#nutrition-date-" + date;

function parseNote(note: { id: string; content: string; createdAt: Date }) {
  try { return { id: note.id, ...JSON.parse(note.content), createdAt: note.createdAt.toISOString() }; }
  catch { return null; }
}

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const date = params.get("date") || new Date().toISOString().slice(0, 10);
    if (!DATE_RE.test(date)) return NextResponse.json({ error: "Data non valida." }, { status: 400 });
    const [entries, recipes] = await Promise.all([
      db.note.findMany({ where: { tags: { contains: "#nutrition-entry" }, AND: [{ tags: { contains: dateTag(date) } }] }, orderBy: { createdAt: "asc" } }),
      db.note.findMany({ where: { tags: { contains: "#nutrition-recipe" } }, orderBy: { createdAt: "desc" }, take: 100 }),
    ]);
    return NextResponse.json({ date, entries: entries.map(parseNote).filter(Boolean), recipes: recipes.map(parseNote).filter(Boolean) });
  } catch (error) {
    console.error("Nutrition GET failed", error);
    return NextResponse.json({ error: "Diario alimentare non disponibile." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body.kind === "recipe") {
      const name = String(body.name || "").trim();
      const ingredients = Array.isArray(body.ingredients) ? body.ingredients : [];
      const totals = body.totals || {};
      if (!name || name.length > 120 || ingredients.length < 1 || ingredients.length > 30 ||
          ![totals.kcal, totals.protein, totals.carbs, totals.fat].every((v: unknown) => Number.isFinite(Number(v)))) {
        return NextResponse.json({ error: "Ricetta non valida: controlla nome e ingredienti." }, { status: 400 });
      }
      const payload = { kind: "recipe", name, ingredients, totals: { kcal: Number(totals.kcal), protein: Number(totals.protein), carbs: Number(totals.carbs), fat: Number(totals.fat) }, instructions: String(body.instructions || "").slice(0, 2000) };
      const note = await db.note.create({ data: { title: "[Ricetta] " + name.slice(0, 100), content: JSON.stringify(payload), tags: "#nutrition-recipe" } });
      return NextResponse.json({ recipe: parseNote(note) }, { status: 201 });
    }
    const date = String(body.date || ""), meal = String(body.meal || ""), food = String(body.food || "").trim();
    const grams = Number(body.grams), kcal = Number(body.kcal), protein = Number(body.protein), carbs = Number(body.carbs), fat = Number(body.fat);
    if (!DATE_RE.test(date) || !MEALS.includes(meal) || !food || food.length > 240 ||
        ![grams, kcal, protein, carbs, fat].every(Number.isFinite) || grams <= 0 ||
        [kcal, protein, carbs, fat].some(value => value < 0 || value > 10000) || grams > 10000) {
      return NextResponse.json({ error: "Controlla alimento, grammatura e valori nutrizionali." }, { status: 400 });
    }
    const payload = { date, meal, food, grams, kcal, protein, carbs, fat };
    const note = await db.note.create({ data: { title: "[Dieta] " + meal + " · " + food.slice(0, 100), content: JSON.stringify(payload), tags: "#nutrition-entry " + dateTag(date) } });
    return NextResponse.json({ entry: parseNote(note) }, { status: 201 });
  } catch (error) {
    console.error("Nutrition POST failed", error);
    return NextResponse.json({ error: "Non è stato possibile salvare il dato." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json(), id = String(body.id || "");
    const tag = body.kind === "recipe" ? "#nutrition-recipe" : "#nutrition-entry";
    if (!id) return NextResponse.json({ error: "Elemento non valido." }, { status: 400 });
    const note = await db.note.findFirst({ where: { id, tags: { contains: tag } }, select: { id: true } });
    if (!note) return NextResponse.json({ error: "Elemento non trovato." }, { status: 404 });
    await db.note.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Nutrition DELETE failed", error);
    return NextResponse.json({ error: "Non è stato possibile eliminare l'elemento." }, { status: 500 });
  }
}
