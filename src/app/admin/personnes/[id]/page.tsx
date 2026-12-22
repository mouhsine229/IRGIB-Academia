import {notFound} from "next/navigation";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";
import {PageHead} from "@/components/space";
import {updatePersonAction} from "@/app/actions/academic-edit";
export default async function PersonDetail({params}:{params:Promise<{id:string}>}){
  await requireRole("ADMIN");const {id}=await params;
  const [user,classes]=await Promise.all([db.user.findFirst({where:{id,role:{in:["STUDENT","TEACHER"]}},include:{student:true,teacher:{include:{assignments:{include:{course:true}}}}}}),db.academicClass.findMany({where:{active:true},orderBy:{name:"asc"}})]);
  if(!user)notFound();
  return <main className="page"><PageHead kicker="Gestion des comptes" title={`${user.firstName} ${user.lastName}`} subtitle={`Identifiant · ${user.login}`}/><div className="grid-main"><form className="card" action={updatePersonAction.bind(null,id)}><h2 style={{fontSize:16}}>Informations personnelles</h2>
    <label className="label">Prénom</label><input className="input" name="firstName" defaultValue={user.firstName} required/>
    <label className="label">Nom</label><input className="input" name="lastName" defaultValue={user.lastName} required/>
    {user.student&&<><label className="label">Classe principale</label><select className="input" name="classId" defaultValue={user.student.classId}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></>}
    <button className="btn btn-primary" style={{marginTop:15}}>Enregistrer</button></form>
    {user.teacher&&<section className="card"><h2 style={{fontSize:16}}>Historique des affectations</h2>{user.teacher.assignments.length?user.teacher.assignments.map(a=><div className="quick" key={a.id}><strong>{a.course.title}</strong><span>{a.status}</span></div>):<div className="empty">Aucune affectation.</div>}</section>}
  </div></main>;
}
