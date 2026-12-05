import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildExecutionFocus } from "@/lib/execution-focus";

export const runtime="nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const [projects,tasks,projectCount,taskCount]=await Promise.all([
      db.project.findMany({select:{id:true,name:true,status:true},orderBy:{updatedAt:"desc"},take:200}),
      db.task.findMany({select:{id:true,projectId:true,title:true,completed:true,createdAt:true},orderBy:{createdAt:"asc"},take:2000}),
      db.project.count(),db.task.count(),
    ]);
    const result=buildExecutionFocus(projects,tasks,[]);
    return NextResponse.json({...result,coverage:{...result.coverage,truncated:{projects:projectCount>projects.length,tasks:taskCount>tasks.length,decisions:false},decisionReviewsAvailable:false}},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Execution focus failed:",error);
    return NextResponse.json({error:"Focus operativo temporaneamente non disponibile."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
