import Link from "next/link";
import {notFound} from "next/navigation";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";
import {PageHead} from "@/components/space";
import {updateCourseAction,updateSectionAction,moveSectionAction,deleteSectionAction,updateQuestionAction,deleteQuestionAction} from "@/app/actions/course-edit";
import {ConfirmSubmit} from "@/components/confirm-submit";

export default async function EditCourse({params}:{params:Promise<{id:string}>}){
  await requireRole("ADMIN");const {id}=await params;
  const course=await db.course.findUnique({where:{id},include:{sections:{orderBy:{position:"asc"}},questions:{orderBy:{position:"asc"}},_count:{select:{sessions:true}}}});
  if(!course)notFound();
  return <main className="page"><PageHead kicker="Catalogue pédagogique" title="Modifier le cours" subtitle={course.title} action={<Link className="btn" href={`/admin/cours/${id}`}>Retour au cours</Link>}/>
    {course._count.sessions>0?<div className="card"><h2 style={{fontSize:17}}>Contenu publié</h2><p className="sub">Ce cours est déjà associé à une session. Créez un nouveau cours pour préserver les contenus utilisés.</p></div>:<div className="grid-main">
      <form className="card" action={updateCourseAction.bind(null,id)}><h2 style={{fontSize:16}}>Informations générales</h2>
        <label className="label">Titre</label><input className="input" name="title" defaultValue={course.title} required/>
        <label className="label">Matière</label><input className="input" name="subject" defaultValue={course.subject} required/>
        <label className="label">Description</label><textarea className="input" name="description" defaultValue={course.description} rows={5} required/>
        <label className="label">Objectifs, un par ligne</label><textarea className="input" name="objectives" defaultValue={course.objectives.join("\n")} rows={4}/>
        <label className="label">Année académique</label><input className="input" name="academicYear" defaultValue={course.academicYear??""}/>
        <button className="btn btn-primary" style={{marginTop:15}}>Enregistrer les informations</button>
      </form>
      <section className="card"><h2 style={{fontSize:16}}>Sections du cours</h2>{course.sections.length?course.sections.map((s,i)=><article key={s.id} style={{borderTop:"1px solid #e4ebef",marginTop:15,paddingTop:15}}>
        <div className="eyebrow">Section {i+1}</div><form action={updateSectionAction.bind(null,id,s.id)}><label className="label">Titre</label><input className="input" name="title" defaultValue={s.title} required/>
          <label className="label">Contenu</label><textarea className="input" name="body" defaultValue={s.body} rows={5} required/>
          <label className="label">Point d’attention</label><textarea className="input" name="attention" defaultValue={s.attention??""} rows={2}/>
          <button className="btn" style={{marginTop:10}}>Enregistrer la section</button></form>
        <form action={moveSectionAction.bind(null,id,s.id)} style={{display:"flex",gap:8,marginTop:8}}><button className="btn" name="direction" value="up" disabled={i===0}>Monter</button><button className="btn" name="direction" value="down" disabled={i===course.sections.length-1}>Descendre</button></form>
        <form action={deleteSectionAction.bind(null,id,s.id)} style={{marginTop:8}}><ConfirmSubmit message="Supprimer cette section et ses contrôles ?">Supprimer la section</ConfirmSubmit></form>
      </article>):<p className="sub">Aucune section.</p>}</section>
    </div>}
    {course._count.sessions===0&&<section className="card" style={{marginTop:16}}><h2 style={{fontSize:16}}>Questions du cours</h2>{course.questions.length?course.questions.map((q,i)=><article key={q.id} style={{borderTop:"1px solid #e4ebef",marginTop:15,paddingTop:15}}>
      <div className="eyebrow">Question {i+1} · {q.purpose==="READING_CHECK"?"Contrôle de lecture":"Évaluation finale"}</div>
      <form action={updateQuestionAction.bind(null,id,q.id)}><label className="label">Énoncé</label><textarea className="input" name="prompt" defaultValue={q.prompt} required rows={2}/>
        {q.type!=="TRUE_FALSE"&&q.options.map((o,j)=><div key={j}><label className="label">Option {j+1}</label><input className="input" name="option" defaultValue={o} required/></div>)}
        <label className="label">Index de la réponse correcte, à partir de 0</label><input className="input" name="correctAnswer" type="number" min={0} max={7} defaultValue={q.correctAnswer} required/>
        <label className="label">Barème</label><input className="input" name="points" type="number" min={0.01} max={100} step={0.01} defaultValue={q.points.toString()} required/>
        <button className="btn btn-primary" style={{marginTop:10}}>Enregistrer la question</button></form>
      <form action={deleteQuestionAction.bind(null,id,q.id)} style={{marginTop:8}}><ConfirmSubmit message="Supprimer cette question ?">Supprimer la question</ConfirmSubmit></form>
    </article>):<p className="sub">Ajoutez des questions depuis la fiche du cours.</p>}</section>}
  </main>;
}
