import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

export async function POST(req: Request) {
  try {
    const { url } = await req.json();
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const html = await res.text();
    const $ = cheerio.load(html);
    // Rimuove script e stili
    $("script, style, nav, footer, header").remove();
    const text = $("body").text().replace(/\s+/g, " ").trim();
    return NextResponse.json({ text: text.slice(0, 15000) });
  } catch (e: any) { return NextResponse.json({ error: "Impossibile leggere l'URL" }, { status: 500 }); }
}