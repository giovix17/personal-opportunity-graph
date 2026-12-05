import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildPortfolioIntelligence } from "@/lib/portfolio-intelligence";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET() {
  try {
    const [projects,tasks,projectCount,taskCount]=await Promise.all([
      db.project.findMany({select:{id:true,name:true,status:true,blueprint:true,updatedAt:true},orderBy:{updatedAt:"desc"},take:100}),
      db.task.findMany({select:{id:true,projectId:true,title:true,completed:true,createdAt:true},orderBy:{createdAt:"asc"},take:1000}),
      db.project.count(),db.task.count(),
    ]);
    const result=buildPortfolioIntelligence(projects,tasks);
    return NextResponse.json({...result,coverage:{projectsAnalyzed:projects.length,tasksAnalyzed:tasks.length,truncated:{projects:projectCount>projects.length,tasks:taskCount>tasks.length}}},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Portfolio intelligence failed:",error);
    return NextResponse.json({error:"Analisi del portafoglio non disponibile."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
