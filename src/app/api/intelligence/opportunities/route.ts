import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { buildOpportunityCandidates } from "@/lib/opportunity-intelligence";
import { attachOpportunitySourceLineage } from "@/lib/opportunity-source-lineage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const trustedWhere = { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } };

async function readSignals() {
  const [nodes, edges, skills, opportunities] = await Promise.all([
    db.graphNode.findMany({ where: trustedWhere, select: { id:true,type:true,label:true,description:true,source:true,confidence:true }, take:100, orderBy:{updatedAt:"desc"} }),
    db.graphEdge.findMany({ where:{approved:true}, select:{sourceId:true,targetId:true,type:true,motivation:true,relevance:true,approved:true}, take:250 }),
    db.skill.findMany({ select:{name:true,category:true,currentLevel:true,targetLevel:true} }),
    db.opportunity.findMany({ select:{name:true,status:true}, take:200 }),
  ]);
  return { nodes, edges, skills, opportunities };
}
export async function GET() {
  try {
    const {nodes,edges,skills,opportunities}=await readSignals();
    const candidates=buildOpportunityCandidates(nodes,edges,skills,opportunities);
    const items=await attachOpportunitySourceLineage(candidates,nodes);
    return NextResponse.json({ items, meta:{confirmedSignals:nodes.length,approvedConnections:edges.length,generatedAt:new Date().toISOString(),method:"deterministic-pair-and-triad-evidence-rules",persisted:false} }, {headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Opportunity intelligence failed:",error);
    return NextResponse.json({error:"Il radar delle opportunità non è temporaneamente disponibile.",items:[]},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
const saveSchema=z.object({key:z.string().trim().min(3).max(300)});
export async function POST(request:Request) {
  try {
    const input=saveSchema.safeParse(await request.json());
    if(!input.success) return NextResponse.json({error:"Proposta non valida."},{status:400});
    const {nodes,edges,skills,opportunities}=await readSignals();
    const candidate=buildOpportunityCandidates(nodes,edges,skills,opportunities).find(item=>item.key===input.data.key);
    if(!candidate) return NextResponse.json({error:"La proposta non è più disponibile o è già stata salvata. Aggiorna il radar."},{status:409});
    const [enrichedCandidate]=await attachOpportunitySourceLineage([candidate],nodes);
    const item=await db.$transaction(async tx=>{
      const duplicate=await tx.opportunity.findFirst({where:{name:candidate.title}});
      if(duplicate) return null;
      return tx.opportunity.create({data:{
        name:candidate.title,
        description:candidate.rationale+"\n\nPrimo esperimento: "+candidate.experiment,
        problem:candidate.evidence.map(signal=>signal.label).join(" × "),
        target:"Da validare con un piccolo esperimento",
        solution:candidate.experiment,
        scores:JSON.stringify({evidenceScore:candidate.score,explanation:candidate.scoreExplanation,evidenceStrength:candidate.evidenceStrength,connection:candidate.connection,connections:candidate.connections,evidence:candidate.evidence,sourceLineage:enrichedCandidate.evidence}),
        weightedScore:candidate.score/20,status:"NEW",linkedNodeIds:JSON.stringify(candidate.evidence.map(signal=>signal.id)),
      }});
    });
    if(!item) return NextResponse.json({error:"Esiste già un'opportunità con questo titolo."},{status:409});
    return NextResponse.json({item},{status:201,headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Opportunity candidate save failed:",error);
    return NextResponse.json({error:"Non è stato possibile salvare la proposta."},{status:500});
  }
}
