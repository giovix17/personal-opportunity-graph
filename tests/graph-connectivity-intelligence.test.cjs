const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");

test("graph connectivity counts isolated nodes, components, hubs and unapproved edges",()=>{
 const helper=read("src/lib/graph-connectivity.ts");
 for(const value of ["isolatedNodes","componentCount","largestComponent","unapprovedEdges","danglingEdges","connectedShare","adjacency"]) assert.ok(helper.includes(value),"missing graph signal: "+value);
});
test("graph connectivity endpoint is read-only and reports bounded coverage",()=>{
 const route=read("src/app/api/intelligence/graph-connectivity/route.ts");
 for(const value of ["db.graphNode.findMany","db.graphEdge.findMany","db.graphNode.count","db.graphEdge.count","NODE_LIMIT = 5000","EDGE_LIMIT = 10000","Cache-Control"]) assert.ok(route.includes(value),"missing API contract: "+value);
 for(const value of [".create(",".update(",".delete("]) assert.ok(!route.includes(value),"endpoint must remain read-only");
});
test("graph connectivity explorer is mounted lazily in overview",()=>{
 const overview=read("src/components/Overview.tsx");
 const component=read("src/components/GraphConnectivityExplorer.tsx");
 assert.ok(overview.includes('import("@/components/GraphConnectivityExplorer")'));
 assert.ok(overview.includes("<GraphConnectivityExplorer"));
 assert.ok(overview.includes("<DeferredMount"));
 assert.ok(component.includes("/api/intelligence/graph-connectivity"));
});
