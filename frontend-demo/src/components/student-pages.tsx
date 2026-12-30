"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, BookOpenCheck, ClipboardList, Clock3, FileText, Lightbulb, Video } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { formatDate, personName, visibleSessions } from "@/lib/demo-repository";
import type { CourseSession, Enrollment } from "@/lib/types";
import { Missing, Notifications, Preferences, Results } from "./admin-pages";
import { Dashboard } from "./dashboard";
import { Badge, Confirm, EmptyState, Field, Modal, PageHeader, Progress } from "./ui";
import { DocumentViewer } from "./document-viewer";
import { EssaySubmission, SubmittedFiles, submissionStatus } from "./submissions";
import { TeacherAvatar } from "./teacher-profile";
import { AgendaPage } from "./insight-pages";
import { CourseDiscussions } from "./course-discussions";

export function StudentPages({ parts }: { parts: string[] }) {
  const { data, personId } = useDemo();
  const [area, id, sub] = parts;
  if (area === "agenda") return <AgendaPage role="STUDENT" />;
  if (area === "discussions") return <CourseDiscussions />;
  if (!area) return <Dashboard />;
  if (area === "session" && id) return sub === "evaluation" ? <Evaluation id={id} /> : <Reader id={id} />;
  if (area === "mes-cours" || area === "bibliotheque") {
    const library = area === "bibliotheque";
    const sessions = visibleSessions(data, "STUDENT", personId).filter(s => !library || !["Annulée", "Archivée"].includes(s.status));
    return <CourseCards sessions={sessions} library={library} />;
  }
  if (area === "resultats") return <Results />;
  if (area === "notifications") return <Notifications />;
  if (area === "profil") return <Preferences profile />;
  return <Missing />;
}
function CourseCards({ sessions, library }: { sessions: CourseSession[]; library: boolean }) {
  const { data, personId } = useDemo();
  const [filter, setFilter] = useState("Tous");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const states = ["Tous", "À commencer", "Lecture en cours", "Lecture terminée", "Évaluation en cours", "Soumis", "Expiré"];
  const rows = sessions.map(s => ({ session: s, course: data.courses.find(c => c.id === s.courseId)!, enrollment: data.enrollments.find(e => e.sessionId === s.id && e.studentId === personId)! }))
    .filter(r => r.course && r.enrollment && (filter === "Tous" || r.enrollment.status === filter)
      && (!subject || r.course.subject === subject) && r.course.title.toLowerCase().includes(search.toLowerCase()));
  return <><PageHeader eyebrow="Mon apprentissage" title={library ? "Ma bibliothèque" : "Mes cours"} description={library ? "Retrouvez les supports de vos cours accessibles." : "Suivez vos sessions et reprenez votre apprentissage."} />
    {library && <section className="library-hero" aria-label="Votre bibliothèque pédagogique">
      <div className="library-hero-copy"><span className="library-kicker">CENTRE DE RESSOURCES</span><h2>Apprenez à votre rythme.</h2><p>Vos documents et vidéos, réunis au même endroit. Reprenez chaque cours là où vous l’avez laissé.</p></div>
      <div className="library-hero-side"><div><BookOpenCheck size={19} /><strong>{rows.length}</strong><span>cours accessibles</span></div><div><Video size={19} /><strong>{rows.filter(row => row.course.resources.some(resource => resource.type.startsWith("video/"))).length}</strong><span>cours vidéo</span></div></div>
      <div className="library-orbit library-orbit-one" /><div className="library-orbit library-orbit-two" />
    </section>}
    <div className="tabs">{states.map(s => <button key={s} className={filter === s ? "selected" : ""} onClick={() => setFilter(s)}>{s}</button>)}</div>
    <div className="table-tools standalone-tools"><Field label="Rechercher"><input value={search} placeholder="Titre du cours" onChange={e => setSearch(e.target.value)} /></Field>
      <Field label="Matière"><select value={subject} onChange={e => setSubject(e.target.value)}><option value="">Toutes</option>{[...new Set(data.courses.filter(c => sessions.some(s => s.courseId === c.id)).map(c => c.subject))].map(s => <option key={s}>{s}</option>)}</select></Field></div>
    <div className="course-grid">{rows.map(({ session: s, course: c, enrollment: e }) => <article className="course-card" key={s.id}>
      <div className={`course-card-art ${library ? "library-card-art" : ""}`}><BookOpen size={27} /><span>{c.subject}</span>{library && <small>{c.resources.some(resource => resource.type.startsWith("video/")) ? "SUPPORT VIDÉO" : "SUPPORT DE COURS"}</small>}</div>
      <div className="course-card-body"><div className="panel-heading"><span className="section-kicker">{c.level}</span><Badge>{c.exercise?.type === "EXPOSE" ? submissionStatus(e, c) : e.status}</Badge></div>
        <h2>{c.title}</h2><p>{personName(data, s.teacherId)}</p><p className="muted"><Clock3 size={15} /> Clôture · {formatDate(s.closes)}</p>
        {c.exercise && <div className="student-exercise-summary"><span><ClipboardList size={17} /></span><div><strong>{c.exercise.type === "QCM" ? "QCM à répondre" : c.exercise.title}</strong><small>{e.status === "À commencer" ? "À réaliser après la consultation du support" : e.status === "Lecture en cours" ? "Poursuivez le support pour débloquer l’exercice" : e.status === "Lecture terminée" ? "Prêt à commencer" : e.status === "Évaluation en cours" ? "En cours · reprenez où vous en étiez" : e.status === "Soumis" ? c.exercise.type === "EXPOSE" ? "Travail remis" : "Réponses envoyées" : "Session terminée"}</small></div></div>}
        <Progress value={e.status === "Soumis" || e.status === "Lecture terminée" && !c.exercise ? 100 : e.status === "Évaluation en cours" ? 72 : e.status === "Lecture en cours" ? 38 : e.status === "Lecture terminée" ? 60 : e.section / Math.max(1, c.sections.length) * 100} label="Progression" />
        <Link className="btn btn-outline" href={`/etudiant/session/${s.id}`}>{c.exercise && e.status === "Lecture terminée" ? c.exercise.type === "QCM" ? "Répondre au QCM" : "Remettre le travail" : c.exercise && e.status === "Évaluation en cours" ? c.exercise.type === "QCM" ? "Reprendre le QCM" : "Reprendre la remise" : c.exercise && e.status === "Soumis" ? "Voir le résultat" : e.status === "À commencer" ? "Ouvrir le cours" : "Consulter"} <ArrowRight size={16} /></Link>
      </div></article>)}</div>
    {!rows.length && <EmptyState title="Aucun cours trouvé" description="Modifiez vos filtres ou consultez une autre catégorie." />}
  </>;
}
function useStudentSession(id: string) {
  const { data, personId } = useDemo();
  const session = visibleSessions(data, "STUDENT", personId).find(s => s.id === id);
  const course = data.courses.find(c => c.id === session?.courseId);
  const enrollment = data.enrollments.find(e => e.sessionId === id && e.studentId === personId);
  return { session, course, enrollment };
}
function DemoTimer({ startedAt, duration, onExpire }: { startedAt: number; duration: number; onExpire: () => void }) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((startedAt + duration * 60_000 - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) { window.clearInterval(interval); onExpire(); }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [startedAt, duration, onExpire]);
  const value = seconds ?? duration * 60;
  return <span className="timer"><Clock3 size={16} /> Temps restant · {String(Math.floor(value / 60)).padStart(2, "0")}:{String(value % 60).padStart(2, "0")}</span>;
}
function Reader({ id }: { id: string }) {
  const { data, mutate } = useDemo();
  const { session, course, enrollment } = useStudentSession(id);
  const router = useRouter();
  const [index, setIndex] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [verifiedVideos, setVerifiedVideos] = useState<Record<string, boolean>>({});
  const enrollmentId = enrollment?.id;
  const expire = useCallback(() => {
    if (!enrollmentId) return;
    mutate(d => { const item = d.enrollments.find(x => x.id === enrollmentId)!; item.status = "Expiré"; item.submittedAt = new Date().toISOString(); }, "Temps de lecture écoulé.");
  }, [enrollmentId, mutate]);
  if (!session || !course || !enrollment) return <Missing />;
  const e = enrollment;
  const videoResources = course.resources.filter(resource => resource.type.startsWith("video/"));
  const videosVerified = videoResources.every(resource => verifiedVideos[`${e.id}:${resource.id}`] === true);
  const chapter = Math.min(index ?? e.section, Math.max(0, course.sections.length - 1));
  const section = course.sections[chapter];
  const checks = course.questions.filter(q => q.sectionId === section?.id);
  const complete = checks.every(q => e.checks[q.id] !== undefined);
  const finished = e.status === "Soumis" || e.status === "Expiré";
  const update = (fn: (item: Enrollment) => void, message?: string) => mutate(d => { fn(d.enrollments.find(x => x.id === e.id)!); }, message);
  if (["Annulée", "Archivée", "Planifiée"].includes(session.status)) return <><PageHeader title="Session indisponible" description={`Cette session est ${session.status.toLowerCase()} .`} /><Link className="btn btn-outline" href="/etudiant/mes-cours">Retour à mes cours</Link></>;
  if (course.delivery === "Document") return <>
    <PageHeader eyebrow="Cours attribué" title={course.title} description={`${course.program ?? course.subject} · ${personName(data, session.teacherId)}`}
      action={e.startedAt && e.status === "Lecture en cours" ? <DemoTimer startedAt={e.startedAt} duration={session.duration} onExpire={expire} /> : undefined} />
    <section className="panel content-panel"><div className="panel-heading"><h2>Document pédagogique</h2><Badge>{course.exercise?.type === "EXPOSE" ? submissionStatus(e, course) : e.status}</Badge></div>
      <div className="identity-line"><TeacherAvatar person={data.people.find(p => p.id === session.teacherId)} /><span>{personName(data, session.teacherId)}</span></div>
      <p className="muted">Durée attribuée · {session.duration} minutes · Clôture · {new Date(session.closes).toLocaleString("fr-FR")}</p>{course.description && <p>{course.description}</p>}
      {e.status === "À commencer" ? <button className="btn btn-primary" onClick={() => { void update(item => { item.status = "Lecture en cours"; item.startedAt = Date.now(); }, "Lecture commencée."); }}>Commencer la lecture</button>
        : <>{course.resources.map(r => { const watchId = `${e.id}:${r.id}`; return <DocumentViewer key={r.id} resource={r} videoWatchKey={r.type.startsWith("video/") ? e.id : undefined}
            onVideoVerified={verified => setVerifiedVideos(current => current[watchId] === verified ? current : { ...current, [watchId]: verified })} />; })}
          {e.status === "Lecture en cours" && videoResources.length > 0 && <p className="video-gate-note" role="status">
            {videosVerified ? "Toutes les vidéos sont validées. Vous pouvez poursuivre." : "Regardez au moins 90 % de chaque vidéo, à vitesse normale 1×, pour poursuivre."}
          </p>}
          {e.status === "Lecture en cours" && <button className="btn btn-primary" disabled={!videosVerified} title={!videosVerified ? "La vidéo doit être regardée à vitesse normale avant de continuer." : undefined} onClick={() => {
            if (course.exercise) {
              void update(item => { item.status = "Évaluation en cours"; item.section = 1; }).then(saved => { if (saved) router.push("/etudiant/session/" + id + "/evaluation"); });
            } else void update(item => { item.status = "Lecture terminée"; item.section = 1; item.submittedAt = new Date().toISOString(); }, "Lecture terminée.");
          }}>{course.exercise ? "Accéder à l’exercice" : "Marquer la lecture comme terminée"}</button>}
          {e.status === "Lecture terminée" && course.exercise && <div className="recap-block">
            <h3>{course.exercise.type === "EXPOSE" ? course.exercise.title : "QCM du cours"}</h3>
            <p>Votre support est consulté. Vous pouvez maintenant ouvrir l’exercice et répondre aux questions ou remettre votre travail.</p>
            <button className="btn btn-primary" onClick={() => {
              void update(item => { item.status = "Évaluation en cours"; item.section = Math.max(1, item.section); }).then(saved => {
                if (saved) router.push("/etudiant/session/" + id + "/evaluation");
              });
            }}>{course.exercise.type === "EXPOSE" ? "Ouvrir le travail à remettre" : "Répondre au QCM"}</button>
          </div>}
          {e.status === "Évaluation en cours" && <Link className="btn btn-primary" href={"/etudiant/session/" + id + "/evaluation"}>Reprendre l’exercice</Link>}
          {e.submission && <div className="recap-block"><h3>Travail remis</h3><SubmittedFiles entry={e} /></div>}
          {e.status === "Soumis" && !e.submission && <Link className="btn btn-outline" href="/etudiant/resultats">Voir mes résultats</Link>}</>}
    </section><Link className="btn btn-outline" href="/etudiant/mes-cours">Retour à mes cours</Link>
  </>;
  return <>
    <PageHeader eyebrow="Lecteur de cours" title={course.title} description={`${course.subject} · ${personName(data, session.teacherId)}`}
      action={e.startedAt && e.status !== "Soumis" && e.status !== "Expiré" ? <DemoTimer startedAt={e.startedAt} duration={session.duration} onExpire={expire} /> : undefined} />
    {e.status === "À commencer" ? <section className="panel content-panel"><Badge>{session.status}</Badge><h2>Prêt à commencer ?</h2><p>Vous disposez de {session.duration} minutes pour la lecture et l’évaluation.</p>
      <button className="btn btn-primary" onClick={() => update(item => { item.status = "Lecture en cours"; item.startedAt = Date.now(); }, "Lecture commencée.")}>Commencer la lecture <ArrowRight size={16} /></button></section>
      : <div className="reader-grid">
        <aside className="panel reader-nav"><h2>Chapitres</h2><Progress value={Math.min(100, e.section / Math.max(1, course.sections.length) * 100)} label="Lecture" />
          {course.sections.map((s, i) => <button className={i === chapter ? "chapter-active" : ""} key={s.id} onClick={() => setIndex(i)}><span>{String(i + 1).padStart(2, "0")}</span>{s.title}</button>)}
        </aside>
        <section className="panel reader-content"><div className="section-kicker">Chapitre {chapter + 1} sur {course.sections.length}</div>
          <h2>{section?.title ?? "Contenu du cours"}</h2><p className="reading-text">{section?.body ?? course.description}</p>
          {section?.note && <div className="note-box"><Lightbulb size={19} /><div><strong>À retenir</strong><p>{section.note}</p></div></div>}
          {checks.map(q => <div className="checkpoint" key={q.id}><h3>Vérifiez votre compréhension</h3><p>{q.prompt}</p>
            {q.options.map((option, i) => <label className="radio-option" key={i}><input type="radio" name={q.id} checked={e.checks[q.id] === i} disabled={finished} onChange={() => update(item => { item.checks[q.id] = i; })} />{option}</label>)}
            {e.checks[q.id] !== undefined && <p className="feedback">Réponse enregistrée.</p>}
          </div>)}
          <div className="form-actions"><button className="btn btn-outline" disabled={chapter === 0} onClick={() => setIndex(chapter - 1)}><ArrowLeft size={16} /> Précédent</button>
            {chapter < course.sections.length - 1 ? <button className="btn btn-primary" disabled={!complete && !finished} onClick={() => { void update(item => { item.section = Math.max(item.section, chapter + 1); }).then(saved => { if (saved) setIndex(chapter + 1); }); }}>Suivant <ArrowRight size={16} /></button>
              : !finished && <button className="btn btn-primary" disabled={!complete || course.sections.some(s => course.questions.some(q => q.sectionId === s.id && e.checks[q.id] === undefined))} onClick={() => {
                void update(item => { item.section = course.sections.length; item.status = "Évaluation en cours"; }, "Lecture terminée.").then(saved => { if (saved) router.push(`/etudiant/session/${id}/evaluation`); });
              }}>Accéder à l’évaluation <ArrowRight size={16} /></button>}
          </div>
          {finished && <Link className="btn btn-outline" href="/etudiant/resultats">Voir mes résultats</Link>}
        </section>
      </div>}
    <section className="panel content-panel"><h2>Supports pédagogiques</h2>{course.resources.length ? course.resources.map(r => <div className="resource-row" key={r.id}><FileText size={19} /><span><strong>{r.name}</strong><small>{r.type} · {Math.ceil(r.size / 1024)} Ko</small></span><button className="btn btn-outline" onClick={() => setPreview(r.id)}>Consulter</button></div>) : <p className="muted">Aucun support associé.</p>}</section>
    {preview && <Modal title={course.resources.find(r => r.id === preview)?.name ?? "Support"} onClose={() => setPreview(null)}>
      {course.resources.find(r => r.id === preview)?.preview ? <iframe className="preview-frame" title="Aperçu du support" src={course.resources.find(r => r.id === preview)?.preview} />
        : <p>Consultez les notions et les exemples présentés dans les chapitres du cours. Revoyez les notions et les exemples présentés dans les chapitres du cours.</p>}
    </Modal>}
  </>;
}
function Evaluation({ id }: { id: string }) {
  const { mutate } = useDemo();
  const { session, course, enrollment } = useStudentSession(id);
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const duration = session?.duration ?? 0;
  const startedAt = enrollment?.startedAt;
  useEffect(() => {
    if (!startedAt) return;
    const deadline = enrollment?.dueAt ? new Date(enrollment.dueAt).getTime() : startedAt + duration * 60_000;
    const timer = window.setInterval(() => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, duration, enrollment?.dueAt]);
  if (!session || !course || !enrollment) return <Missing />;
  if (enrollment.status !== "Évaluation en cours" || session.status !== "Ouverte") return <><PageHeader title="Évaluation indisponible" description="Terminez la lecture ou consultez votre résultat." /><Link className="btn btn-outline" href={`/etudiant/session/${id}`}>Retour au cours</Link></>;
  if (course.exercise?.type === "EXPOSE") return <EssaySubmission course={course} entry={enrollment} sessionId={id} duration={session.duration} closes={session.closes} />;
  const questions = course.questions.filter(q => !q.sectionId);
  const question = questions[index];
  const expired = seconds === 0;
  const submit = async (expire = false) => {
    const saved = await mutate(d => { const item = d.enrollments.find(e => e.id === enrollment.id)!; item.status = "Soumis"; item.submittedAt = new Date().toISOString(); }, expire ? "Temps écoulé." : "Évaluation soumise.");
    if (saved) router.push("/etudiant/resultats");
  };
  return <><PageHeader eyebrow="Évaluation" title={course.title} description="Répondez aux questions dans le temps imparti." />
    <section className="panel editor-panel"><div className="panel-heading"><strong>Question {index + 1} sur {questions.length}</strong>
      <span className="timer"><Clock3 size={16} /> {String(Math.floor((seconds ?? duration * 60) / 60)).padStart(2, "0")}:{String((seconds ?? duration * 60) % 60).padStart(2, "0")}</span></div>
      <Progress value={questions.length ? Object.keys(enrollment.answers).filter(k => questions.some(q => q.id === k)).length / questions.length * 100 : 0} label="Questions renseignées" />
      {question && <fieldset className="question-block" disabled={expired}><legend>{question.prompt}</legend>{question.options.map((option, i) => <label className="radio-option" key={i}>
        <input type="radio" name={question.id} checked={enrollment.answers[question.id] === i} onChange={() => { void mutate(d => { d.enrollments.find(e => e.id === enrollment.id)!.answers[question.id] = i; }); }} />{option}</label>)}</fieldset>}
      <div className="question-nav">{questions.map((q, i) => <button className={index === i ? "selected" : ""} key={q.id} onClick={() => setIndex(i)} aria-label={`Question ${i + 1}`}>{i + 1}{enrollment.answers[q.id] !== undefined && " ·"}</button>)}</div>
      <div className="form-actions"><button className="btn btn-outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>Précédent</button>
        <button className="btn btn-outline" disabled={index >= questions.length - 1} onClick={() => setIndex(index + 1)}>Suivant</button>
        <button className="btn btn-primary" onClick={() => setConfirm(true)}>Soumettre mes réponses</button>
      </div>
      {expired && <div className="info-box">Temps écoulé. <button className="btn btn-outline" onClick={() => { void submit(true); }}>Voir le résultat</button></div>}
    </section>
    {confirm && <Confirm title="Confirmer la remise ?" description={`Vous avez renseigné ${Object.keys(enrollment.answers).length} question(s) sur ${questions.length}. Confirmez-vous la soumission ?`} onClose={() => setConfirm(false)} onConfirm={() => { void submit(expired); }} />}
  </>;
}
