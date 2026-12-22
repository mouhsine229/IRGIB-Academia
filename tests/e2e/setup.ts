import {PrismaClient} from "@prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";
import argon2 from "argon2";
import {mkdir,writeFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
export default async function setup(){
  const url=process.env.TEST_DATABASE_URL;
  if(!url||!new URL(url).pathname.endsWith("_test"))throw new Error("Base de test dédiée requise.");
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
  const suffix=Date.now().toString();const password="Test-academia-2026!";
  const passwordHash=await argon2.hash(password);
  try{
    const cls=await db.academicClass.create({data:{name:`Classe test ${suffix}`,level:"Test"}});
    const second=await db.academicClass.create({data:{name:`Autre classe ${suffix}`,level:"Test"}});
    const admin=await db.user.create({data:{login:`ADMIN${suffix}`,firstName:"Admin",lastName:"Test",role:"ADMIN",passwordHash,mustChangePassword:false}});
    const teacher=await db.user.create({data:{login:`TEACHER${suffix}`,firstName:"Enseignant",lastName:"Test",role:"TEACHER",passwordHash,mustChangePassword:false,teacher:{create:{}}},include:{teacher:true}});
    await db.user.create({data:{login:`TEACHERB${suffix}`,firstName:"Autre",lastName:"Enseignant",role:"TEACHER",passwordHash,mustChangePassword:false,teacher:{create:{}}}});
    const student=await db.user.create({data:{login:`STUDENT${suffix}`,firstName:"Étudiant",lastName:"Test",role:"STUDENT",passwordHash,mustChangePassword:false,student:{create:{classId:cls.id}}}});
    await db.user.create({data:{login:`STUDENTB${suffix}`,firstName:"Autre",lastName:"Étudiant",role:"STUDENT",passwordHash,mustChangePassword:false,student:{create:{classId:second.id}}}});
    const course=await db.course.create({data:{title:`Cours test ${suffix}`,subject:"Mathématiques",description:"Cours de recette fonctionnelle.",objectives:["Comprendre les fractions"],sections:{create:[{title:"Introduction",body:"Première section de lecture.",position:0},{title:"Application",body:"Deuxième section de lecture.",position:1}]}}});
    const storageName = `${randomUUID()}.pdf`;
    const content = Buffer.from("%PDF-1.4\nSupport pédagogique de recette\n%%EOF\n");
    await mkdir("test-results/uploads", {recursive:true});
    await writeFile(`test-results/uploads/${storageName}`, content);
    await db.courseResource.create({data:{courseId:course.id,uploadedById:admin.id,originalName:"Support de cours.pdf",storageName,mimeType:"application/pdf",sizeBytes:content.length}});
    const section=await db.courseSection.findFirstOrThrow({where:{courseId:course.id,position:0}});
    await db.question.createMany({data:[{courseId:course.id,sectionId:section.id,type:"TRUE_FALSE",purpose:"READING_CHECK",prompt:"Contrôle de lecture",options:["Vrai","Faux"],correctAnswer:0},{courseId:course.id,type:"SINGLE_CHOICE",purpose:"ASSESSMENT",prompt:"Question finale",options:["Réponse A","Réponse B"],correctAnswer:1}]});
    const assignment=await db.assignment.create({data:{courseId:course.id,teacherId:teacher.teacher!.id,createdById:admin.id,classes:{create:{classId:cls.id}}}});
    await db.notification.create({data:{userId:teacher.id,title:"Nouveau cours attribué",body:course.title,href:`/enseignant/affectations/${assignment.id}`}});
    await mkdir("test-results",{recursive:true});await writeFile("test-results/fixture.json",JSON.stringify({admin:admin.login,teacher:teacher.login,student:student.login,password,courseId:course.id,courseTitle:course.title,teacherId:teacher.teacher!.id,classId:cls.id,assignmentId:assignment.id}),"utf8");
  }finally{await db.$disconnect();}
}
