import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MEALS = ["pranzo", "merenda", "cena", "pre-nanna", "colazione", "altro"];
const dateTag = (date: string) => "#nutrition-date-" + date;

function parseEntry(note: { id: string; content: string; createdAt: Date }) {
  try { return { id: note.id, ...JSON.parse(note.content), createdAt: note.createdAt.toISOString() }; }
  catch { return null; }
}

export async function GET(request: Request) {
  try {
    const date = new URL(request.url).searchParams.get("date") || new Date().toISOString().slice(0, 10);
    if (!DATE_RE.test(date)) return NextResponse.json({ error: "Data non valida." }, { status: 400 });
    const notes = await db.note.findMany({
      where: { tags: { contains: "#nutrition-entry" }, AND: [{ tags: { contains: dateTag(date) } }] },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ date, entries: notes.map(parseEntry).filter(Boolean) });
  } catch (error) {
    console.error("Nutrition GET failed", error);
    return NextResponse.json({ error: "Diario alimentare non disponibile." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const date = String(body.date || "");
    const meal = String(body.meal || "");
    const food = String(body.food || "").trim();
    const grams = Number(body.grams), kcal = Number(body.kcal), protein = Number(body.protein), carbs = Number(body.carbs), fat = Number(body.fat);
    if (!DATE_RE.test(date) || !MEALS.includes(meal) || !food || food.length > 240 ||
        ![grams, kcal, protein, carbs, fat].every(Number.isFinite) || grams <= 0 ||
        [kcal, protein, carbs, fat].some(value => value < 0 || value > 10000) || grams > 10000) {
      return NextResponse.json({ error: "Controlla alimento, grammatura e valori nutrizionali." }, { status: 400 });
    }
    const payload = { date, meal, food, grams, kcal, protein, carbs, fat };
    const note = await db.note.create({
      data: { title: "[Dieta] " + meal + " · " + food.slice(0, 100), content: JSON.stringify(payload), tags: "#nutrition-entry " + dateTag(date) },
    });
    return NextResponse.json({ entry: parseEntry(note) }, { status: 201 });
  } catch (error) {
    console.error("Nutrition POST failed", error);
    return NextResponse.json({ error: "Non è stato possibile salvare il pasto." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Elemento non valido." }, { status: 400 });
    const note = await db.note.findFirst({ where: { id, tags: { contains: "#nutrition-entry" } }, select: { id: true } });
    if (!note) return NextResponse.json({ error: "Pasto non trovato." }, { status: 404 });
    await db.note.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Nutrition DELETE failed", error);
    return NextResponse.json({ error: "Non è stato possibile eliminare il pasto." }, { status: 500 });
  }
}
