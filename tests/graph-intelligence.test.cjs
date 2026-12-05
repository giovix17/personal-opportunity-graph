const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const filename=path.resolve(__dirname,"../src/lib/graph-intelligence.ts"),source=fs.readFileSync(filename,"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const loaded=new Module(filename,module);loaded.filename=filename;loaded.paths=Module._nodeModulePaths(path.dirname(filename));loaded._compile(compiled,filename);
const {buildGraphIntelligence}=loaded.exports;
test("only approved edges contribute to connectivity and trusted signal counts",()=>{const result=buildGraphIntelligence([{id:"a",label:"Interest",type:"INTEREST",confidence:"DECLARED"},{id:"b",label:"Skill",type:"SKILL",confidence:"VERIFIED"},{id:"c",label:"Hypothesis",type:"SKILL",confidence:"HYPOTHESIS"},{id:"d",label:"Rejected",type:"PROBLEM",confidence:"REJECTED"}],[{sourceId:"a",targetId:"b",approved:true},{sourceId:"a",targetId:"c",approved:false},{sourceId:"b",targetId:"missing",approved:true}]);assert.equal(result.totals.trustedNodes,2);assert.equal(result.totals.rejectedNodes,1);assert.equal(result.totals.approvedConnections,1);assert.equal(result.totals.pendingConnections,1);assert.equal(result.totals.isolatedNodes,2);assert.equal(result.hubs[0].label,"Interest");});
test("empty and self-referencing graph data are safe",()=>{const result=buildGraphIntelligence([{id:"a",label:"A",type:"GOAL",confidence:"DECLARED"}],[{sourceId:"a",targetId:"a",approved:true}]);assert.equal(result.totals.nodes,1);assert.equal(result.totals.approvedConnections,0);assert.equal(result.totals.isolatedNodes,1);const empty=buildGraphIntelligence([],[]);assert.equal(empty.totals.nodes,0);assert.deepEqual(empty.hubs,[]);});

test("superseded nodes are historical, not trusted or unverified", () => {
  const result = buildGraphIntelligence([
    { id: "current", label: "Current", type: "PROFILE", confidence: "DECLARED" },
    { id: "old", label: "Old", type: "PROFILE", confidence: "SUPERSEDED" },
  ], []);
  assert.equal(result.totals.trustedNodes, 1);
  assert.equal(result.totals.supersededNodes, 1);
  assert.equal(result.totals.unverifiedNodes, 0);
});
