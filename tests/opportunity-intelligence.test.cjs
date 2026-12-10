const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const filename=path.resolve(__dirname,"../src/lib/opportunity-intelligence.ts"),source=fs.readFileSync(filename,"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const loaded=new Module(filename,module);loaded.filename=filename;loaded.paths=Module._nodeModulePaths(path.dirname(filename));loaded._compile(compiled,filename);
const {buildOpportunityCandidates}=loaded.exports;
const nodes=[
{id:"interest",type:"INTEREST",label:"Musica rap",description:null,confidence:"DECLARED"},
{id:"skill",type:"SKILL",label:"Video editing",description:null,confidence:"VERIFIED"},
{id:"problem",type:"PROBLEM",label:"Promozione artisti emergenti",description:null,confidence:"MANUAL"},
{id:"hypothesis",type:"SKILL",label:"Machine learning",description:null,confidence:"HYPOTHESIS"}];
test("only declared, verified or manual signals create candidates",()=>{const result=buildOpportunityCandidates(nodes,[],[],[]);assert.equal(result.length,3);assert.ok(result.every(x=>!x.evidence.some(y=>y.id==="hypothesis")));});
test("approved connections strengthen evidence and registered skill gaps are explained",()=>{const result=buildOpportunityCandidates(nodes,[{sourceId:"skill",targetId:"problem",type:"RELATES_TO",motivation:"La competenza può essere applicata alla promozione.",relevance:.9,approved:true}],[{name:"Video editing",category:"Creative",currentLevel:2,targetLevel:4}],[]);const item=result.find(x=>x.angle==="Problema × competenza");assert.ok(item);assert.equal(item.evidenceStrength,"strong");assert.match(item.skillGap,/2\/5/);assert.ok(item.scoreExplanation.some(x=>x.includes("Connessione approvata")));});
test("existing generated titles are suppressed and result count is bounded",()=>{const result=buildOpportunityCandidates(nodes,[],[],[{name:"Micro-progetto su Musica rap",status:"NEW"}]);assert.ok(!result.some(x=>x.title==="Micro-progetto su Musica rap"));assert.ok(result.length<=8);});
test("unapproved edges cannot strengthen candidate evidence or appear as approved rationale",()=>{const result=buildOpportunityCandidates(nodes,[{sourceId:"skill",targetId:"problem",type:"RELATES_TO",motivation:"Suggerimento AI non revisionato.",relevance:1,approved:false}],[],[]);const item=result.find(x=>x.angle==="Problema × competenza");assert.ok(item);assert.equal(item.evidenceStrength,"moderate");assert.equal(item.connection,null);assert.ok(item.scoreExplanation.some(x=>x.includes("Nessuna connessione approvata")));});

test("approved connection provenance and motivation are returned explicitly",()=>{const result=buildOpportunityCandidates(nodes,[{sourceId:"skill",targetId:"problem",type:"RELATES_TO",motivation:"Competenza utile al problema.",relevance:.8,approved:true}],[],[]);const item=result.find(x=>x.angle==="Problema × competenza");assert.equal(item.connection.type,"RELATES_TO");assert.equal(item.connection.motivation,"Competenza utile al problema.");assert.equal(item.connection.relevance,.8);assert.ok(item.scoreExplanation.some(x=>x.includes("Connessione approvata")));});

test("three-signal opportunities require at least two approved relationships and preserve all provenance",()=>{
 const edges=[
  {sourceId:"interest",targetId:"skill",type:"INTEREST_TO_SKILL",motivation:"La competenza può essere applicata al settore.",relevance:.8,approved:true},
  {sourceId:"skill",targetId:"problem",type:"SKILL_TO_PROBLEM",motivation:"La competenza affronta il problema.",relevance:.9,approved:true}
 ];
 const result=buildOpportunityCandidates(nodes,edges,[{name:"Video editing",category:"Creative",currentLevel:2,targetLevel:4}],[]);
 const item=result.find(x=>x.angle==="Interesse × competenza × problema");
 assert.ok(item);
 assert.equal(item.evidence.length,3);
 assert.equal(item.connections.length,2);
 assert.equal(item.evidenceStrength,"strong");
 assert.match(item.title,/Musica rap/);
 assert.ok(item.scoreExplanation.some(line=>line.includes("2 relazioni approvate")));
 assert.match(item.skillGap,/2\/5/);
});

test("a single approved edge is insufficient to manufacture a three-signal opportunity",()=>{
 const result=buildOpportunityCandidates(nodes,[{sourceId:"interest",targetId:"skill",type:"RELATED",motivation:null,relevance:1,approved:true}],[],[]);
 assert.equal(result.some(item=>item.angle==="Interesse × competenza × problema"),false);
});

test("unapproved relationships cannot complete a three-signal opportunity",()=>{
 const edges=[
  {sourceId:"interest",targetId:"skill",type:"RELATED",motivation:null,relevance:1,approved:true},
  {sourceId:"skill",targetId:"problem",type:"SUGGESTED",motivation:"AI suggestion",relevance:1,approved:false}
 ];
 const result=buildOpportunityCandidates(nodes,edges,[],[]);
 assert.equal(result.some(item=>item.angle==="Interesse × competenza × problema"),false);
});

test("goal-project-skill triads preserve the project path and both approved connections",()=>{
 const signals=[
  {id:"goal",type:"GOAL",label:"Lanciare il prodotto",description:null,confidence:"DECLARED"},
  {id:"project",type:"PROJECT",label:"Personal Intelligence System",description:null,confidence:"VERIFIED"},
  {id:"skill",type:"SKILL",label:"TypeScript",description:null,confidence:"MANUAL"}
 ];
 const edges=[
  {sourceId:"goal",targetId:"project",type:"SUPPORTS",motivation:"Il progetto serve l'obiettivo.",relevance:.9,approved:true},
  {sourceId:"project",targetId:"skill",type:"REQUIRES",motivation:"Il progetto richiede questa competenza.",relevance:.8,approved:true}
 ];
 const result=buildOpportunityCandidates(signals,edges,[],[]);
 const item=result.find(candidate=>candidate.angle==="Progetto × obiettivo × competenza");
 assert.ok(item);
 assert.match(item.title,/Personal Intelligence System/);
 assert.equal(item.evidence.length,3);
 assert.equal(item.connections.length,2);
});

test("existing opportunity titles suppress duplicate triadic suggestions",()=>{
 const edges=[
  {sourceId:"interest",targetId:"skill",type:"RELATED",motivation:null,relevance:.8,approved:true},
  {sourceId:"skill",targetId:"problem",type:"RELATED",motivation:null,relevance:.8,approved:true}
 ];
 const title="Validare Musica rap per risolvere Promozione artisti emergenti";
 const result=buildOpportunityCandidates(nodes,edges,[],[{name:title,status:"PAUSED"}]);
 assert.equal(result.some(item=>item.title===title),false);
});

test("saved opportunities and activated experiments retain all approved relationship provenance",()=>{
 const saveRoute=fs.readFileSync(path.resolve(__dirname,"../src/app/api/intelligence/opportunities/route.ts"),"utf8");
 const activationRoute=fs.readFileSync(path.resolve(__dirname,"../src/app/api/intelligence/opportunities/activate/route.ts"),"utf8");
 assert.match(saveRoute,/connections:\s*candidate\.connections/);
 assert.match(activationRoute,/connections:\s*candidate\.connections/);
 assert.match(activationRoute,/connections: candidate\.connections/);
});
