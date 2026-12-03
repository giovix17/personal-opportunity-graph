import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length < 2) return NextResponse.json({ foods: [] });
  if (query.length > 100) return NextResponse.json({ error: "Ricerca troppo lunga." }, { status: 400 });
  try {
    const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    url.searchParams.set("search_terms", query);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "12");
    url.searchParams.set("fields", "code,product_name,brands,nutriments,quantity");
    const response = await fetch(url.toString(), { headers: { "User-Agent": "PersonalOpportunityGraph/1.0 (nutrition workspace)" }, signal: AbortSignal.timeout(9000), next: { revalidate: 21600 } });
    if (!response.ok) throw new Error("Food database unavailable");
    const data = await response.json();
    const foods = (data.products || []).map((p: any) => {
      const n = p.nutriments || {};
      const rawKcal = n["energy-kcal_100g"] ?? (n["energy-kj_100g"] != null ? Number(n["energy-kj_100g"]) / 4.184 : null);
      const values = [rawKcal, n.proteins_100g, n.carbohydrates_100g, n.fat_100g].map(Number);
      if (!p.product_name || values.some(v => !Number.isFinite(v))) return null;
      const [kcal, protein, carbs, fat] = values;
      return { id: String(p.code || p.product_name), name: String(p.product_name).trim(), brand: p.brands ? String(p.brands).slice(0, 100) : "", quantity: p.quantity ? String(p.quantity) : "", per100: { kcal: Math.max(0,kcal), protein: Math.max(0,protein), carbs: Math.max(0,carbs), fat: Math.max(0,fat) }, source: "Open Food Facts" };
    }).filter(Boolean).slice(0, 12);
    return NextResponse.json({ foods });
  } catch (error) {
    console.error("Food database search failed", error);
    return NextResponse.json({ error: "Database alimentare momentaneamente non raggiungibile. Puoi registrare il pasto manualmente." }, { status: 503 });
  }
}
