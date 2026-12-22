import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PageHead } from "@/components/space";
import { PublishSessionForm } from "@/components/publish-session-form";
export default async function NewSession(){await requireRole("ADMIN");const[courses,teachers,classes]=await Promise.all([db.course.findMany({orderBy:{title:"asc"},select:{id:true,title:true,subject:true}}),db.teacher.findMany({where:{user:{active:true}},include:{user:true},orderBy:{user:{lastName:"asc"}}}),db.academicClass.findMany({where:{active:true},orderBy:{name:"asc"},select:{id:true,name:true}})]);return <main className="page"><PageHead kicker="Diffusion pédagogique" title="Publier une session" subtitle="Le cours doit être attribué et validé par l’enseignant avant publication."/><PublishSessionForm courses={courses} teachers={teachers.map(t=>({id:t.id,name:`${t.user.firstName} ${t.user.lastName}`}))} classes={classes}/></main>}
