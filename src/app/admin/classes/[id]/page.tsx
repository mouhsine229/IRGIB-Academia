import {notFound} from "next/navigation";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";
import {PageHead} from "@/components/space";
import {updateClassAction} from "@/app/actions/academic-edit";
export default async function ClassDetail({params}:{params:Promise<{id:string}>}){
  await requireRole("ADMIN");const {id}=await params;
  const cls=await db.academicClass.findUnique({where:{id},include:{students:{include:{user:true}},teachers:{include:{teacher:{include:{user:true}}}}}});
  if(!cls)notFound();
  return <main className="page"><PageHead kicker="Organisation" title={cls.name} subtitle="Informations et effectifs de la classe."/><div className="grid-main">
    <form className="card" action={updateClassAction.bind(null,id)}><h2 style={{fontSize:16}}>Modifier la classe</h2>
      {[["name","Libellé",cls.name],["level","Niveau",cls.level],["track","Filière",cls.track??""],["academicYear","Année académique",cls.academicYear??""]].map(([key,label,value])=><div key={key}><label className="label">{label}</label><input className="input" name={key} defaultValue={value} required={key==="name"||key==="level"}/></div>)}
      <button className="btn btn-primary" style={{marginTop:15}}>Enregistrer</button></form>
    <section className="card"><div className="card-title"><h2>Étudiants</h2><span className="muted">{cls.students.length}</span></div>{cls.students.length?cls.students.map(s=><div className="quick" key={s.id}><strong>{s.user.lastName} {s.user.firstName}</strong><span>{s.user.login}</span></div>):<div className="empty">Aucun étudiant.</div>}
      <h2 style={{fontSize:16,marginTop:20}}>Enseignants associés</h2>{cls.teachers.map(t=><div className="quick" key={t.teacherId}>{t.teacher.user.firstName} {t.teacher.user.lastName}</div>)}
    </section></div></main>;
}
