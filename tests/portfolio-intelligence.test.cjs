const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const filename=path.resolve(__dirname,"../src/lib/portfolio-intelligence.ts"),source=fs.readFileSync(filename,"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const loaded=new Module(filename,module);loaded.filename=filename;loaded.paths=Module._nodeModulePaths(path.dirname(filename));loaded._compile(compiled,filename);
const {buildPortfolioIntelligence}=loaded.exports,now=new Date("2026-12-04T12:00:00.000Z");
test("portfolio states, progress and orphan references are computed without mutation",()=>{
const projects=[
{id:"p1",name:"Active",status:"IN_PROGRESS",blueprint:JSON.stringify({milestones:["Build","Test"]}),updatedAt:"2026-12-02T12:00:00Z"},
{id:"p2",name:"No tasks",status:"IDEA",blueprint:null,updatedAt:"2026-12-04T10:00:00Z"},
{id:"p3",name:"Review",status:"IN_PROGRESS",blueprint:"{broken",updatedAt:"2026-11-20T12:00:00Z"},
{id:"p4",name:"Done",status:"COMPLETED",blueprint:null,updatedAt:"2026-11-01T12:00:00Z"}];
const tasks=[
{id:"t1",projectId:"p1",title:"First",completed:false,createdAt:"2026-12-01T12:00:00Z"},
{id:"t2",projectId:"p1",title:"Second",completed:true,createdAt:"2026-12-02T12:00:00Z"},
{id:"t3",projectId:"p3",title:"Finished",completed:true,createdAt:"2026-11-01T12:00:00Z"},
{id:"t4",projectId:"missing",title:"Orphan",completed:false,createdAt:"2026-11-01T12:00:00Z"}];
const result=buildPortfolioIntelligence(projects,tasks,now);
assert.equal(result.totals.activeProjects,3);assert.equal(result.totals.projectsReadyToExecute,1);assert.equal(result.totals.projectsNeedingFirstTask,1);assert.equal(result.totals.projectsToReview,1);assert.equal(result.totals.orphanTasks,1);assert.equal(result.items.find(x=>x.id==="p1").completionPercent,50);assert.equal(result.items.find(x=>x.id==="p1").nextRecordedTask.title,"First");assert.equal(result.items.find(x=>x.id==="p1").milestoneCount,2);assert.equal(result.items.find(x=>x.id==="p3").daysSinceUpdate,14);assert.equal(projects[0].blueprint,JSON.stringify({milestones:["Build","Test"]}));
});
test("empty data, malformed plans and invalid dates are safe",()=>{const empty=buildPortfolioIntelligence([],[],now);assert.equal(empty.totals.projects,0);assert.deepEqual(empty.items,[]);const malformed=buildPortfolioIntelligence([{id:"p",name:"Malformed",status:"IDEA",blueprint:"{",updatedAt:"bad"}],[],now);assert.equal(malformed.items[0].hasPlan,false);assert.equal(malformed.items[0].daysSinceUpdate,null);assert.equal(malformed.items[0].state,"NEEDS_FIRST_TASK");});
