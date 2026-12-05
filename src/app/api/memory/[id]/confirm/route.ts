import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { confirmedFactPatch, supersededFactPatch } from "@/lib/memory-facts";
import { readTemporalMemory, writeTemporalMemory } from "@/lib/temporal-memory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function markGraphNodeConfirmed(tx:any, graphNodeId:string|null, now:Date) {
  if(!graphNodeId) return;
  const node=await tx.graphNode.findUnique({where:{id:graphNodeId},select:{id:true,description:true}});
  if(!node) return;
  const previous=readTemporalMemory(node.description);
  const timestamp=now.toISOString();
  await tx.graphNode.update({where:{id:node.id},data:{
    confidence:"DECLARED",
    description:writeTemporalMemory(node.description,{confirmedAt:previous.confirmedAt||timestamp,lastReviewedAt:timestamp,reviewCount:(previous.reviewCount||0)+1}),
  }});
}
const schema = z.object({
  validFrom: z.string().datetime().optional(),
  contradictionId: z.string().optional(),
  supersedesFactId: z.string().optional(),
});
export async function POST(request:Request,context:{params:{id:string}}) {
  try {
    const parsed=schema.safeParse(await request.json().catch(()=>({})));
    if(!parsed.success)return NextResponse.json({error:"Dati di conferma non validi."},{status:400});
    const {id}=context.params;
    const fact=await db.memoryFact.findUnique({where:{id}});
    if(!fact)return NextResponse.json({error:"Fatto non trovato."},{status:404});
    if(fact.archivedAt||fact.status==="ARCHIVED"||fact.status==="SUPERSEDED")return NextResponse.json({error:"Un fatto archiviato o superato non può essere riconfermato."},{status:409});
    const now=new Date(),requestedValidFrom=parsed.data.validFrom?new Date(parsed.data.validFrom):undefined;
    const iso=(value:Date|null|undefined)=>value?value.toISOString():null;
    if(requestedValidFrom&&requestedValidFrom.getTime()>now.getTime())return NextResponse.json({error:"La data di validità non può essere nel futuro."},{status:400});

    if(parsed.data.contradictionId||parsed.data.supersedesFactId) {
      if(!parsed.data.contradictionId||!parsed.data.supersedesFactId||parsed.data.supersedesFactId===id)
        return NextResponse.json({error:"Per risolvere una contraddizione seleziona il fatto precedente e la contraddizione."},{status:400});
      const previous=await db.memoryFact.findUnique({where:{id:parsed.data.supersedesFactId}});
      if(!previous)return NextResponse.json({error:"Il fatto precedente non esiste."},{status:404});
      if(previous.validTo||previous.archivedAt||previous.status==="ARCHIVED"||previous.status==="SUPERSEDED")
        return NextResponse.json({error:"Il fatto precedente non è più attivo."},{status:409});
      if(previous.subjectKey!==fact.subjectKey||previous.propertyKey!==fact.propertyKey||previous.contextKey!==fact.contextKey)
        return NextResponse.json({error:"I due fatti non appartengono allo stesso soggetto, proprietà e contesto."},{status:409});
      const contradiction=await db.contradiction.findFirst({
        where:{id:parsed.data.contradictionId,status:"OPEN",OR:[{factAId:id,factBId:previous.id},{factAId:previous.id,factBId:id}]},
      });
      if(!contradiction)return NextResponse.json({error:"La contraddizione non è aperta o non collega i due fatti selezionati."},{status:409});
      const validityBoundary=requestedValidFrom??fact.validFrom??now;
      if(previous.validFrom&&validityBoundary.getTime()<=previous.validFrom.getTime())
        return NextResponse.json({error:"La nuova validità deve iniziare dopo l'inizio del fatto che viene superato."},{status:400});

      const result=await db.$transaction(async tx=>{
        const updated=await tx.memoryFact.update({
          where:{id},
          data:{...confirmedFactPatch(now,requestedValidFrom??fact.validFrom,fact.confirmedAt),supersededById:null},
        });
        const superseded=await tx.memoryFact.update({where:{id:previous.id},data:supersededFactPatch(validityBoundary,id)});
        await markGraphNodeConfirmed(tx,fact.graphNodeId,now);
        if(previous.graphNodeId) {
          const otherActive=await tx.memoryFact.findFirst({where:{graphNodeId:previous.graphNodeId,id:{not:previous.id},status:"CONFIRMED",validTo:null,archivedAt:null},select:{id:true}});
          if(!otherActive) await tx.graphNode.updateMany({where:{id:previous.graphNodeId},data:{confidence:"SUPERSEDED"}});
        }
        await tx.contradiction.update({where:{id:contradiction.id},data:{status:"RESOLVED",resolution:"MANUAL_CONFIRMATION",resolvedAt:now}});
        await tx.memoryEvent.create({data:{
          factId:id,eventType:"confirmed",actor:"USER",
          previousState:{status:fact.status,validFrom:iso(fact.validFrom),validTo:iso(fact.validTo)},
          nextState:{status:"CONFIRMED",validFrom:iso(requestedValidFrom??fact.validFrom??now),confirmedAt:iso(fact.confirmedAt??now),lastVerifiedAt:iso(now)},
          metadata:{contradictionId:contradiction.id,supersedesFactId:previous.id,validityBoundary:validityBoundary.toISOString()},
        }});
        await tx.memoryEvent.create({data:{
          factId:previous.id,eventType:"contradicted",actor:"USER",
          previousState:{status:previous.status,validFrom:iso(previous.validFrom),validTo:iso(previous.validTo)},
          nextState:{status:"SUPERSEDED",validTo:validityBoundary.toISOString(),supersededById:id},
          metadata:{contradictionId:contradiction.id,confirmedFactId:id},
        }});
        return {fact:updated,superseded,contradictionId:contradiction.id};
      });
      return NextResponse.json({ok:true,...result},{headers:{"Cache-Control":"no-store"}});
    }

    const updated=await db.$transaction(async tx=>{
      const result=await tx.memoryFact.update({
        where:{id},
        data:{...confirmedFactPatch(now,requestedValidFrom??fact.validFrom,fact.confirmedAt),supersededById:null},
      });
      if(fact.graphNodeId) await tx.graphNode.updateMany({where:{id:fact.graphNodeId},data:{confidence:"DECLARED"}});
      await tx.memoryEvent.create({data:{
        factId:id,eventType:"confirmed",actor:"USER",
        previousState:{status:fact.status,validFrom:iso(fact.validFrom),lastVerifiedAt:iso(fact.lastVerifiedAt)},
        nextState:{status:"CONFIRMED",validFrom:iso(requestedValidFrom??fact.validFrom??now),confirmedAt:iso(fact.confirmedAt??now),lastVerifiedAt:iso(now)},
        metadata:{action:fact.status==="CONFIRMED"?"reconfirmed":"confirmed"},
      }});
      return result;
    });
    return NextResponse.json({ok:true,fact:updated},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Memory fact confirmation failed:",error);
    return NextResponse.json({error:"Non è stato possibile confermare il fatto."},{status:500});
  }
}
