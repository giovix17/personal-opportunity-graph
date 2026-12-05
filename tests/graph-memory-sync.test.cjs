const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const filename=path.resolve(__dirname,"../src/lib/graph-memory-sync.ts"),source=fs.readFileSync(filename,"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const loaded=new Module(filename,module);loaded.filename=filename;loaded.paths=Module._nodeModulePaths(path.dirname(filename));loaded._compile(compiled,filename);
const {resolveGraphMemoryConfidence}=loaded.exports;
test("a confirmed fact keeps its graph node declared",()=>assert.equal(resolveGraphMemoryConfidence(["PROPOSED","CONFIRMED"],"SUPERSEDED"),"DECLARED"));
test("a remaining proposed fact keeps its graph node reviewable",()=>assert.equal(resolveGraphMemoryConfidence(["PROPOSED"],"REJECTED"),"HYPOTHESIS"));
test("a graph node becomes superseded only when no active facts remain",()=>assert.equal(resolveGraphMemoryConfidence([],"SUPERSEDED"),"SUPERSEDED"));
test("an archived rejected candidate remains rejected when no active facts remain",()=>assert.equal(resolveGraphMemoryConfidence([],"REJECTED"),"REJECTED"));
