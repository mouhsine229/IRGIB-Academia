import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead } from "@/components/space";
import { TimedFormGroup } from "@/components/countdown";
import { AnswerAutoSave, SubmitEvaluation } from "@/components/answer-autosave";
import { submitAttemptAction } from "@/app/actions/student";

export default async function Evaluation({ params, searchParams }: { params: Promise<{ sessionId: string }>; searchParams: Promise<{ tentative?: string }> }) {
  const user = await currentUser();
  if (!user || user.role !== "STUDENT" || user.mustChangePassword) redirect("/connexion");
  const { sessionId } = await params;
  const { tentative } = await searchParams;
  const attempt = tentative ? await db.attempt.findFirst({where:{id:tentative,enrollment:{sessionId,student:{userId:user.id}},submittedAt:null},include:{answers:true,enrollment:{include:{session:{include:{course:{include:{questions:{where:{purpose:"ASSESSMENT"},orderBy:{position:"asc"}}}}}}}}}}) : null;
  if (!attempt) redirect(`/etudiant/session/${sessionId}`);
  const submit = submitAttemptAction.bind(null, sessionId, attempt.id);
  const serverNow = new Date();
  return <main className="page"><PageHead kicker="Évaluation chronométrée" title={attempt.enrollment.session.course.title} subtitle="Les réponses sont enregistrées par le serveur. Les bonnes réponses restent confidentielles." />
    <section className="card"><TimedFormGroup deadline={attempt.dueAt.toISOString()} serverNow={serverNow.toISOString()}>
      {attempt.enrollment.session.course.questions.length ? attempt.enrollment.session.course.questions.map((q, i) => { const saved = attempt.answers.find(a => a.questionId === q.id); return <div key={q.id}><div className="eyebrow" style={{marginTop:14}}>Question {i+1}</div><AnswerAutoSave sessionId={sessionId} attemptId={attempt.id} questionId={q.id} prompt={q.prompt} options={q.options} savedChoice={saved?.choice}/></div> }) : <div className="empty">Aucune question finale n’a été ajoutée à cette évaluation.</div>}
      <SubmitEvaluation attemptId={attempt.id} action={submit} />
    </TimedFormGroup></section>
  </main>;
}
