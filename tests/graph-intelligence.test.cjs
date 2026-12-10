const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const filename=path.resolve(__dirname,"../src/lib/graph-intelligence.ts"),source=fs.readFileSync(filename,"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const loaded=new Module(filename,module);loaded.filename=filename;loaded.paths=Module._nodeModulePaths(path.dirname(filename));loaded._compile(compiled,filename);
const {buildGraphIntelligence}=loaded.exports;
test("only approved edges contribute to connectivity and trusted signal counts",()=>{const result=buildGraphIntelligence([{id:"a",label:"Interest",type:"INTEREST",confidence:"DECLARED"},{id:"b",label:"Skill",type:"SKILL",confidence:"VERIFIED"},{id:"c",label:"Hypothesis",type:"SKILL",confidence:"HYPOTHESIS"},{id:"d",label:"Rejected",type:"PROBLEM",confidence:"REJECTED"}],[{sourceId:"a",targetId:"b",approved:true},{sourceId:"a",targetId:"c",approved:false},{sourceId:"b",targetId:"missing",approved:true}]);assert.equal(result.totals.trustedNodes,2);assert.equal(result.totals.rejectedNodes,1);assert.equal(result.totals.approvedConnections,1);assert.equal(result.totals.pendingConnections,1);assert.equal(result.totals.isolatedNodes,1);assert.equal(result.hubs[0].label,"Interest");});
test("empty and self-referencing graph data are safe",()=>{const result=buildGraphIntelligence([{id:"a",label:"A",type:"GOAL",confidence:"DECLARED"}],[{sourceId:"a",targetId:"a",approved:true}]);assert.equal(result.totals.nodes,1);assert.equal(result.totals.approvedConnections,0);assert.equal(result.totals.isolatedNodes,1);const empty=buildGraphIntelligence([],[]);assert.equal(empty.totals.nodes,0);assert.deepEqual(empty.hubs,[]);});


test("rejected nodes cannot contribute to hubs, approved edges or isolation metrics",()=>{
 const result=buildGraphIntelligence(
  [{id:"a",label:"Active A",type:"INTEREST",confidence:"DECLARED"},{id:"b",label:"Active B",type:"SKILL",confidence:"VERIFIED"},{id:"r",label:"Rejected",type:"PROBLEM",confidence:"REJECTED"}],
  [{sourceId:"a",targetId:"b",approved:true},{sourceId:"a",targetId:"r",approved:true},{sourceId:"r",targetId:"b",approved:true}]
 );
 assert.equal(result.totals.nodes,3);
 assert.equal(result.totals.approvedConnections,1);
 assert.equal(result.totals.isolatedNodes,0);
 assert.equal(result.hubs.length,2);
 assert.ok(result.hubs.every(node=>node.id!=="r"));
 assert.ok(result.isolated.every(node=>node.id!=="r"));
});

test("pending edges and rejected endpoints do not strengthen active graph relationships",()=>{
 const result=buildGraphIntelligence(
  [{id:"a",label:"A",type:"INTEREST",confidence:"DECLARED"},{id:"b",label:"B",type:"SKILL",confidence:"HYPOTHESIS"},{id:"r",label:"R",type:"KNOWLEDGE",confidence:"REJECTED"}],
  [{sourceId:"a",targetId:"b",approved:false},{sourceId:"a",targetId:"r",approved:true}]
 );
 assert.equal(result.totals.approvedConnections,0);
 assert.equal(result.totals.pendingConnections,1);
 assert.equal(result.totals.isolatedNodes,2);
 assert.equal(result.isolated.length,2);
});


test("AI graph discovery excludes reference knowledge nodes and edges",()=>{
 const route=fs.readFileSync(path.resolve(__dirname,"../src/app/api/graph/discover/route.ts"),"utf8");
 assert.match(route,/type: \{ not: "KNOWLEDGE" \}/);
 assert.match(route,/source: \{ confidence: \{ not: "REJECTED" \}, type: \{ not: "KNOWLEDGE" \} \}/);
 assert.match(route,/target: \{ confidence: \{ not: "REJECTED" \}, type: \{ not: "KNOWLEDGE" \} \}/);
});


test("knowledge nodes remain in inventory but never affect personal graph metrics",()=>{
 const result=buildGraphIntelligence(
  [{id:"p",label:"Personal",type:"INTEREST",confidence:"DECLARED"},{id:"k",label:"Reference note",type:"KNOWLEDGE",confidence:"DECLARED"}],
  [{sourceId:"p",targetId:"k",approved:true}]
 );
 assert.equal(result.totals.nodes,2);
 assert.equal(result.byType.KNOWLEDGE,1);
 assert.equal(result.totals.approvedConnections,0);
 assert.equal(result.totals.isolatedNodes,1);
 assert.deepEqual(result.hubs,[]);
 assert.equal(result.isolated[0].id,"p");
});
