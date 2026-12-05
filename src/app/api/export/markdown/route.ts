import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// These handlers read live user data and must never run during static prerendering.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const projects = await db.project.findMany();
  const opps = await db.opportunity.findMany();
  
  let md = `# Personal Opportunity Graph - Export\n\nData: ${new Date().toLocaleDateString()}\n\n`;
  md += `## 🚀 Progetti\n\n`;
  projects.forEach(p => { md += `### ${p.name}\nStato: ${p.status}\n\n${p.description}\n\n`; });
  
  md += `\n## 💡 Opportunità\n\n`;
  opps.forEach(o => { md += `### ${o.name}\nPunteggio: ${o.weightedScore?.toFixed(1)}/5\n\n${o.description}\n\n`; });

  return new NextResponse(md, {
    headers: { "Content-Type": "text/markdown", "Content-Disposition": 'attachment; filename="pog_export.md"' },
  });
}
