export type GraphNodeInput={id:string;label:string;type:string;confidence:string};
export type GraphEdgeInput={sourceId:string;targetId:string;approved:boolean;relevance?:number};
const TRUSTED=new Set(["DECLARED","VERIFIED","MANUAL"]);
export function buildGraphIntelligence(nodes:GraphNodeInput[],edges:GraphEdgeInput[]){
 const ids=new Set(nodes.map(node=>node.id));
 const valid=edges.filter(edge=>ids.has(edge.sourceId)&&ids.has(edge.targetId)&&edge.sourceId!==edge.targetId);
 const approved=valid.filter(edge=>edge.approved),pending=valid.filter(edge=>!edge.approved);
 const degree=new Map<string,number>(nodes.map(node=>[node.id,0]));
 for(const edge of approved){degree.set(edge.sourceId,(degree.get(edge.sourceId)??0)+1);degree.set(edge.targetId,(degree.get(edge.targetId)??0)+1);}
 const hubs=nodes.map(node=>({id:node.id,label:node.label,type:node.type,connections:degree.get(node.id)??0})).filter(node=>node.connections>0).sort((a,b)=>b.connections-a.connections||a.label.localeCompare(b.label)).slice(0,5);
 const isolated=nodes.filter(node=>(degree.get(node.id)??0)===0).slice(0,8).map(({id,label,type,confidence})=>({id,label,type,confidence}));
 const byType:Record<string,number>={};for(const node of nodes)byType[node.type]=(byType[node.type]??0)+1;
 return {totals:{nodes:nodes.length,approvedConnections:approved.length,pendingConnections:pending.length,trustedNodes:nodes.filter(node=>TRUSTED.has(node.confidence)).length,rejectedNodes:nodes.filter(node=>node.confidence==="REJECTED").length,supersededNodes:nodes.filter(node=>node.confidence==="SUPERSEDED").length,unverifiedNodes:nodes.filter(node=>!TRUSTED.has(node.confidence)&&node.confidence!=="REJECTED"&&node.confidence!=="SUPERSEDED").length,isolatedNodes:nodes.filter(node=>(degree.get(node.id)??0)===0).length},byType,hubs,isolated,methodology:"Le connessioni approvate determinano il grado dei nodi. I suggerimenti non approvati non aumentano la forza delle relazioni; gli elementi isolati sono segnalazioni da esaminare, non errori automatici."};
}
