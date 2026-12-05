import { Prisma } from "@prisma/client";

export type GraphMemoryConfidence = "DECLARED" | "HYPOTHESIS" | "SUPERSEDED" | "REJECTED";

export function resolveGraphMemoryConfidence(statuses:string[],fallback:GraphMemoryConfidence):GraphMemoryConfidence {
  if(statuses.includes("CONFIRMED")) return "DECLARED";
  if(statuses.includes("PROPOSED")) return "HYPOTHESIS";
  return fallback;
}

export async function syncGraphNodeConfidence(
  tx:Prisma.TransactionClient,
  graphNodeId:string|null,
  fallback:GraphMemoryConfidence,
) {
  if(!graphNodeId) return null;
  const facts=await tx.memoryFact.findMany({
    where:{graphNodeId,archivedAt:null,validTo:null,status:{notIn:["ARCHIVED","SUPERSEDED"]}},
    select:{status:true},
  });
  const confidence=resolveGraphMemoryConfidence(facts.map(fact=>fact.status),fallback);
  await tx.graphNode.updateMany({where:{id:graphNodeId},data:{confidence}});
  return confidence;
}
