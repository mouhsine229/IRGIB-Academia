"use server";
import {redirect} from "next/navigation";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";

export async function changeSessionStateAction(id:string,fd:FormData){
  const actor=await requireRole("ADMIN");
  const state=String(fd.get("state"));const reason=String(fd.get("reason")??"").trim();
  if(!["CLOSED","CANCELLED","ARCHIVED"].includes(state)||reason.length<5||reason.length>1000)throw new Error("État ou motif invalide.");
  await db.$transaction(async tx=>{
    const session=await tx.session.findUnique({where:{id}});
    if(!session)throw new Error("Session introuvable.");
    const allowed=state==="ARCHIVED"?["CLOSED","CANCELLED"]:["SCHEDULED","OPEN"];
    if(!allowed.includes(session.status))throw new Error("Transition indisponible.");
    await tx.session.update({where:{id},data:{status:state as "CLOSED"|"CANCELLED"|"ARCHIVED",...(state==="CLOSED"?{closesAt:new Date()}: {})}});
    await tx.auditEvent.create({data:{actorId:actor.id,action:`SESSION_${state}`,objectType:"Session",objectId:id,outcome:"SUCCESS",reason}});
  });
  redirect(`/admin/sessions/${id}`);
}
