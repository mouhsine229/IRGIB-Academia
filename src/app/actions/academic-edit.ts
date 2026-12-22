"use server";
import {z} from "zod";
import {redirect} from "next/navigation";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";

export async function updateClassAction(id:string,fd:FormData){
  const actor=await requireRole("ADMIN");
  const data=z.object({name:z.string().trim().min(2).max(100),level:z.string().trim().min(1).max(80),track:z.string().trim().max(100),academicYear:z.string().trim().max(30)}).parse(Object.fromEntries(["name","level","track","academicYear"].map(k=>[k,String(fd.get(k)??"")])));
  await db.$transaction([db.academicClass.update({where:{id},data}),db.auditEvent.create({data:{actorId:actor.id,action:"CLASS_UPDATED",objectType:"AcademicClass",objectId:id,outcome:"SUCCESS"}})]);
  redirect("/admin/classes");
}
export async function updatePersonAction(userId:string,fd:FormData){
  const actor=await requireRole("ADMIN");
  const user=await db.user.findFirst({where:{id:userId,role:{in:["STUDENT","TEACHER"]}},include:{student:true}});
  if(!user)throw new Error("Compte introuvable.");
  const names=z.object({firstName:z.string().trim().min(1).max(100),lastName:z.string().trim().min(1).max(100)}).parse({firstName:fd.get("firstName"),lastName:fd.get("lastName")});
  const classId=String(fd.get("classId")??"");
  if(user.student&&!await db.academicClass.findFirst({where:{id:classId,active:true}}))throw new Error("Classe invalide.");
  await db.$transaction(async tx=>{
    await tx.user.update({where:{id:userId},data:names});
    if(user.student)await tx.student.update({where:{id:user.student.id},data:{classId}});
    await tx.auditEvent.create({data:{actorId:actor.id,action:"PERSON_UPDATED",objectType:"User",objectId:userId,outcome:"SUCCESS"}});
  });
  redirect(user.role==="STUDENT"?"/admin/etudiants":"/admin/enseignants");
}
