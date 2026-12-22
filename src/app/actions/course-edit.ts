"use server";
import {z} from "zod";
import {redirect} from "next/navigation";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";

async function editable(courseId:string){
  const user=await requireRole("ADMIN");
  const course=await db.course.findUnique({where:{id:courseId}});
  if(!course||await db.session.count({where:{courseId}}))throw new Error("Ce cours est absent ou déjà utilisé dans une session.");
  return user;
}
export async function updateCourseAction(id:string,fd:FormData){
  const actor=await editable(id);
  const p=z.object({title:z.string().trim().min(3).max(180),subject:z.string().trim().min(2).max(120),description:z.string().trim().min(5).max(10000),academicYear:z.string().trim().max(30)}).parse(Object.fromEntries(["title","subject","description","academicYear"].map(k=>[k,String(fd.get(k)??"")])));
  await db.$transaction([db.course.update({where:{id},data:{...p,objectives:String(fd.get("objectives")??"").split("\n").map(x=>x.trim()).filter(Boolean).slice(0,30)}}),db.auditEvent.create({data:{actorId:actor.id,action:"COURSE_UPDATED",objectType:"Course",objectId:id,outcome:"SUCCESS"}})]);
  redirect(`/admin/cours/${id}`);
}
export async function updateSectionAction(courseId:string,sectionId:string,fd:FormData){
  const actor=await editable(courseId);
  const p=z.object({title:z.string().trim().min(2).max(180),body:z.string().trim().min(1).max(50000),attention:z.string().trim().max(2000)}).parse(Object.fromEntries(["title","body","attention"].map(k=>[k,String(fd.get(k)??"")])));
  const changed=await db.courseSection.updateMany({where:{id:sectionId,courseId},data:p});
  if(!changed.count)throw new Error("Section introuvable.");
  await db.auditEvent.create({data:{actorId:actor.id,action:"SECTION_UPDATED",objectType:"CourseSection",objectId:sectionId,outcome:"SUCCESS"}});
  redirect(`/admin/cours/${courseId}/modifier`);
}
export async function moveSectionAction(courseId:string,sectionId:string,fd:FormData){
  await editable(courseId);const direction=String(fd.get("direction"));
  await db.$transaction(async tx=>{
    const sections=await tx.courseSection.findMany({where:{courseId},orderBy:{position:"asc"}});
    const index=sections.findIndex(s=>s.id===sectionId);const other=index+(direction==="up"?-1:1);
    if(index<0||other<0||other>=sections.length)return;
    await tx.courseSection.update({where:{id:sectionId},data:{position:-1}});
    await tx.courseSection.update({where:{id:sections[other].id},data:{position:sections[index].position}});
    await tx.courseSection.update({where:{id:sectionId},data:{position:sections[other].position}});
  });
  redirect(`/admin/cours/${courseId}/modifier`);
}

export async function deleteSectionAction(courseId:string,sectionId:string){
  const actor=await editable(courseId);
  await db.$transaction(async tx=>{
    const section=await tx.courseSection.findFirst({where:{id:sectionId,courseId}});
    if(!section)throw new Error("Section introuvable.");
    await tx.question.deleteMany({where:{sectionId,courseId}});
    await tx.courseSection.delete({where:{id:sectionId}});
    await tx.auditEvent.create({data:{actorId:actor.id,action:"SECTION_DELETED",objectType:"CourseSection",objectId:sectionId,outcome:"SUCCESS"}});
  });
  redirect(`/admin/cours/${courseId}/modifier`);
}

export async function updateQuestionAction(courseId:string,questionId:string,fd:FormData){
  const actor=await editable(courseId);
  const question=await db.question.findFirst({where:{id:questionId,courseId}});
  if(!question)throw new Error("Question introuvable.");
  const prompt=String(fd.get("prompt")??"").trim();
  const options=question.type==="TRUE_FALSE"?["Vrai","Faux"]:fd.getAll("option").map(String).map(v=>v.trim()).filter(Boolean);
  const correctAnswer=Number(fd.get("correctAnswer"));const points=Number(fd.get("points"));
  if(prompt.length<3||prompt.length>3000||options.length<2||options.length>8||!Number.isInteger(correctAnswer)||correctAnswer<0||correctAnswer>=options.length||!Number.isFinite(points)||points<=0||points>100)throw new Error("Question invalide.");
  await db.$transaction([db.question.update({where:{id:questionId},data:{prompt,options,correctAnswer,points}}),db.auditEvent.create({data:{actorId:actor.id,action:"QUESTION_UPDATED",objectType:"Question",objectId:questionId,outcome:"SUCCESS"}})]);
  redirect(`/admin/cours/${courseId}/modifier`);
}

export async function deleteQuestionAction(courseId:string,questionId:string){
  const actor=await editable(courseId);
  await db.$transaction(async tx=>{
    const removed=await tx.question.deleteMany({where:{id:questionId,courseId}});
    if(!removed.count)throw new Error("Question introuvable.");
    await tx.auditEvent.create({data:{actorId:actor.id,action:"QUESTION_DELETED",objectType:"Question",objectId:questionId,outcome:"SUCCESS"}});
  });
  redirect(`/admin/cours/${courseId}/modifier`);
}
