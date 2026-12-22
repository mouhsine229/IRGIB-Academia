import { CourseResources } from "@/components/course-resources";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead } from "@/components/space";
import { Countdown } from "@/components/countdown";
import { completeReadingAction, saveReadingCheckAction, startCourseAction, startAttemptAction } from "@/app/actions/student";

export default async function StudentSession({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await currentUser();
  if (!user || user.role !== "STUDENT" || user.mustChangePassword) redirect("/connexion");
  const { sessionId } = await params;
  const e = await db.enrollment.findFirst({ where: { sessionId, student: { userId: user.id } }, include: { session: { include: { course: { include: { sections: { orderBy: { position: "asc" }, include: { checks: { where: { purpose: "READING_CHECK" }, orderBy: { position: "asc" } } } }, questions: { where: { purpose: "ASSESSMENT" }, orderBy: { position: "asc" } }, resources: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true }, orderBy: { createdAt: "asc" } } } }, teacher: { include: { user: true } } } }, attempts: { orderBy: { number: "desc" }, take: 1 }, readingResponses: true } });
  if (!e) notFound();
  const now = new Date();
  const available = now >= e.session.opensAt && now < e.session.closesAt && !["CANCELLED", "ARCHIVED"].includes(e.session.status);
  if(now<e.session.opensAt||["CANCELLED","ARCHIVED"].includes(e.session.status)||(now>=e.session.closesAt&&!e.session.reviewAllowed))return <main className="page"><PageHead kicker="Accès à la session" title={e.session.status==="CANCELLED"?"Session annulée":"Session indisponible"} subtitle={now<e.session.opensAt?`La session ouvrira le ${e.session.opensAt.toLocaleString("fr-FR",{timeZone:"Africa/Porto-Novo"})}.`:"La période d’accès à cette session est terminée."}/><Link href="/etudiant" className="btn">Retour à mes cours</Link></main>;
  const start = startCourseAction.bind(null, sessionId);
  const completeReading = completeReadingAction.bind(null, sessionId);
  const beginAssessment = startAttemptAction.bind(null, sessionId);
  return <main className="page"><PageHead kicker="Cours inscrit" title={e.session.course.title} subtitle={`${e.session.course.subject} · ${e.session.teacher.user.firstName} ${e.session.teacher.user.lastName} · ${e.classNameSnapshot}`} />
    {!e.startedAt ? <section className="card" style={{ maxWidth: 720 }}><div className="eyebrow">Activité chronométrée</div><h2 style={{ fontSize: 19 }}>Prêt à commencer ?</h2><p className="sub">Le temps démarre maintenant et couvre la lecture, les contrôles et l’évaluation finale. Une fois commencé, il ne peut pas être remis à zéro.</p><p className="sub">Durée maximale : {e.session.durationMinutes} minutes. Clôture de la session : {e.session.closesAt.toLocaleString("fr-FR", { timeZone: "Africa/Porto-Novo" })}.</p>{available ? <form action={start}><button className="btn btn-primary">Commencer le cours</button></form> : <p className="badge amber">La session n’est pas ouverte.</p>}</section> : <>
      {e.dueAt && <div style={{ marginBottom: 15 }}><Countdown deadline={e.dueAt.toISOString()} serverNow={now.toISOString()} /></div>}
      <div className="grid-main"><section>
        <article className="card"><div className="card-title"><h2>Contenu du cours</h2><span className="badge">{e.status.replaceAll("_", " ")}</span></div><p className="sub">{e.session.course.description}</p>
          {e.session.course.sections.map((section, index) => { const checkCount = section.checks.length; const answered = section.checks.filter(q => e.readingResponses.some(r => r.questionId === q.id)).length; return <article key={section.id} style={{ padding: "18px 0", borderTop: "1px solid #e7edf0" }}><div className="eyebrow">Section {index + 1}</div><h2 style={{ fontSize: 18 }}>{section.title}</h2>{section.attention && <div className="alert" style={{ background: "#fff8e8", borderColor: "#f1dfb5", color: "#795a1b" }}>{section.attention}</div>}<p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, color: "#425969" }}>{section.body}</p>
            {section.checks.map((q, qi) => { const saved = e.readingResponses.find(r => r.questionId === q.id); return <form key={q.id} action={saveReadingCheckAction.bind(null, sessionId, section.id)} style={{ padding: "12px", marginTop: 10, border: "1px solid #e5ecee", borderRadius: 8 }}><strong>Vérification {qi + 1} · {q.prompt}</strong>{q.options.map((option, choice) => <label key={choice} style={{ display: "flex", gap: 8, padding: "7px 0" }}><input type="radio" name="choice" value={choice} defaultChecked={saved?.choice === choice} required />{option}</label>)}<input type="hidden" name="questionId" value={q.id} /><button className="btn">Enregistrer ma réponse</button>{saved && <span className="badge" style={{ marginLeft: 8 }}>Enregistrée</span>}</form> })}
            {checkCount > 0 && <p className="muted" style={{ marginTop: 8 }}>Contrôles enregistrés : {answered} sur {checkCount}</p>}
          </article> })}
        </article>
        <CourseResources resources={e.session.course.resources} />
        <section className="card" style={{ marginTop: 15 }}><h2 style={{ fontSize: 15, marginBottom: 12 }}>Évaluation finale</h2><p className="sub">{e.session.course.questions.length} question(s) · note sur 20. Les contrôles de lecture ne sont pas inclus dans le calcul.</p>
          {e.status === "SUBMITTED" || e.status === "EXPIRED" ? <p className="badge">{e.status === "SUBMITTED" ? "Évaluation remise" : "Évaluation expirée"} · {e.score?.toString() ?? "0"}/20</p> : !available || now >= (e.dueAt ?? e.session.closesAt) ? <p className="muted">Le délai est terminé. Les réponses reçues sont finalisées côté serveur.</p> : e.readingSection < e.session.course.sections.length ? <form action={completeReading}><button className="btn" style={{ marginRight: 10 }}>J’ai terminé la lecture</button><span className="muted">Répondez à tous les contrôles avant de continuer.</span></form> : <form action={beginAssessment}><button className="btn btn-primary">{e.attempts[0] && !e.attempts[0].submittedAt ? "Reprendre l’évaluation" : "Commencer l’évaluation"}</button></form>}
        </section>
      </section><aside className="card"><div className="eyebrow">Informations de session</div><p><strong>Ouverture</strong><br />{e.session.opensAt.toLocaleString("fr-FR", { timeZone: "Africa/Porto-Novo" })}</p><p><strong>Clôture</strong><br />{e.session.closesAt.toLocaleString("fr-FR", { timeZone: "Africa/Porto-Novo" })}</p><p><strong>Lecture suivie</strong><br />{Math.min(e.readingSection, e.session.course.sections.length)} sur {e.session.course.sections.length} sections marquées</p><Link href="/etudiant" className="btn">Retour à mes cours</Link></aside></div>
    </>}</main>;
}
