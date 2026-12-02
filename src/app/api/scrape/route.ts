import { NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { z } from "zod";
import * as cheerio from "cheerio";

const requestSchema = z.object({ url: z.string().url().max(2048) });
const MAX_BYTES = 1_000_000;

function isPrivateAddress(address: string) {
  const value = address.toLowerCase().split("%")[0];
  const version = isIP(value);
  if (version === 4) {
    const parts = value.split(".").map(Number);
    const [a, b] = parts;
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19));
  }
  if (version === 6) {
    if (value === "::" || value === "::1") return true;
    if (value.startsWith("::ffff:")) return isPrivateAddress(value.slice(7));
    return value.startsWith("fc") || value.startsWith("fd") ||
      value.startsWith("fe8") || value.startsWith("fe9") ||
      value.startsWith("fea") || value.startsWith("feb") ||
      value.startsWith("ff");
  }
  return true;
}

async function validatePublicUrl(rawUrl: string) {
  const parsed = new URL(rawUrl);
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Protocollo non consentito");
  if (parsed.username || parsed.password) throw new Error("Credenziali URL non consentite");
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new Error("Host locale non consentito");
  }

  const version = isIP(hostname);
  if (version) {
    if (isPrivateAddress(hostname)) throw new Error("Indirizzo privato non consentito");
  } else {
    const records = await lookup(hostname, { all: true, verbatim: true });
    if (!records.length || records.some(record => isPrivateAddress(record.address))) {
      throw new Error("Host non pubblico o non valido");
    }
  }
  return parsed;
}

export async function POST(req: Request) {
  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Inserisci un URL valido." }, { status: 400 });

    let target = parsed.data.url;
    let response: Response | null = null;
    for (let redirects = 0; redirects <= 3; redirects++) {
      const safeUrl = await validatePublicUrl(target);
      response = await fetch(safeUrl, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
        headers: { "User-Agent": "PersonalOpportunityGraph/1.0", "Accept": "text/html,text/plain;q=0.9" },
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || redirects === 3) throw new Error("Reindirizzamento non consentito");
        target = new URL(location, safeUrl).toString();
        continue;
      }
      break;
    }

    if (!response?.ok) return NextResponse.json({ error: "La pagina non è raggiungibile o ha restituito un errore." }, { status: 422 });
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return NextResponse.json({ error: "La pagina non contiene testo HTML leggibile." }, { status: 415 });
    }
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > MAX_BYTES) return NextResponse.json({ error: "La pagina è troppo grande da importare." }, { status: 413 });

    const html = await response.text();
    if (Buffer.byteLength(html, "utf8") > MAX_BYTES) {
      return NextResponse.json({ error: "La pagina è troppo grande da importare." }, { status: 413 });
    }
    const $ = cheerio.load(html);
    $("script, style, nav, footer, header, noscript, iframe, svg").remove();
    const text = $("body").text().replace(/\s+/g, " ").trim();
    return NextResponse.json({ text: text.slice(0, 15000) });
  } catch (error) {
    console.error("URL import failed:", error);
    return NextResponse.json({ error: "Impossibile leggere questo URL. Verifica che sia pubblico e riprova." }, { status: 422 });
  }
}
