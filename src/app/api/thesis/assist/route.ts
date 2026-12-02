import { NextResponse } from "next/server";
import { generateAIResponse } from "@/lib/openai";

export async function POST(req: Request) {
  try {
    const { text, action, context } = await req.json();
    
    let systemPrompt = "Sei un tutor accademico esperto in Economia, Marketing e Management. Stai assistendo uno studente magistrale nella scrittura della tesi: 'Ecosistemi digitali e fidelizzazione del consumatore'.";
    
    if (action === "IDEAS") systemPrompt += " Suggerisci 3 idee o sotto-punti da sviluppare in questo paragrafo, basandoti sul testo fornito.";
    if (action === "SOURCES") systemPrompt += " Suggerisci 3 teorie, autori o keyword di ricerca (in inglese) che lo studente dovrebbe cercare su Google Scholar per questo specifico argomento.";
    if (action === "IMPROVE") systemPrompt += " Riscrivi il testo fornito rendendolo più formale, accademico, fluido e ben strutturato. Non inventare fatti, migliora solo la forma.";
    if (action === "CRITIQUE") systemPrompt += " Analizza criticamente il testo. Evidenzia 2 punti deboli, salti logici o argomenti che mancano per rendere il paragrafo più solido.";

    const completion = await generateAIResponse([
      { role: "system", content: systemPrompt },
      { role: "user", content: `Titolo Paragrafo: ${context}\n\nTesto attuale:\n${text}` }
    ]);

    return NextResponse.json({ result: completion.choices[0].message.content });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}