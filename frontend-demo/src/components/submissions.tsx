"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, FolderOpen } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { saveDemoFile } from "@/lib/demo-files";
import { courseName, uid } from "@/lib/demo-repository";
import { fileError, fileSize, submissionPolicy } from "@/lib/file-policy";
import type { Course, Enrollment, Resource } from "@/lib/types";
import { DocumentViewer } from "./document-viewer";
import { FileDrop } from "./teacher-profile";
import { Confirm, EmptyState, Field, Modal, PageHeader } from "./ui";

export function submissionStatus(e: Enrollment, course?: Course) {
  if (e.status === "Soumis") return course?.exercise?.type === "EXPOSE" ? "Fichiers remis" : "Soumis";
  if (e.status === "Expiré") return course?.exercise?.type === "EXPOSE" ? "Non remis · Temps écoulé" : "Expiré";
  if (e.status === "À commencer") return "Non commencé";
  return course?.exercise?.type === "EXPOSE" ? "En cours" : e.status;
}
export function SubmittedFiles({ entry }: { entry: Enrollment }) {
  const [open, setOpen] = useState<Resource | null>(null);
  const files = entry.submission?.files ?? [];
  return <div className="stack">
    {entry.submittedAt && <p className="muted">Remis le {new Date(entry.submittedAt).toLocaleString("fr-FR")}</p>}
    {entry.submission?.comment && <p className="preserve-lines">{entry.submission.comment}</p>}
    {files.length ? files.map(f => <div className="resource-row" key={f.id}><FileText size={20} />
      <span><strong>{f.name}</strong><small>{f.type} · {fileSize(f.size)}</small></span>
      <button className="btn btn-outline" onClick={() => setOpen(f)}><FolderOpen size={16} /> Consulter</button>
    </div>) : <p className="muted">Aucun fichier remis.</p>}
    {open && <Modal title={open.name} onClose={() => setOpen(null)}><DocumentViewer resource={open} /></Modal>}
  </div>;
}

export function WorkDetails({ entries }: { entries: Enrollment[] }) {
  const { data } = useDemo();
  return <div className="stack">{entries.length ? entries.map(e => {
    const session = data.sessions.find(s => s.id === e.sessionId);
    const course = data.courses.find(c => c.id === session?.courseId);
    return <section className="recap-block" key={e.id}><h3>{courseName(data, session?.courseId ?? "")}</h3>
      <p>{submissionStatus(e, course)}</p>
      {e.submission && <SubmittedFiles entry={e} />}
      {course?.exercise?.type === "EXPOSE" && e.submission && <RubricGrade entry={e} />}
      {course?.exercise?.type !== "EXPOSE" && e.score !== undefined && <p>Note · {e.score}/20</p>}
      {course?.exercise?.type !== "EXPOSE" && e.status === "Soumis" && course && Object.keys(e.answers).length > 0 &&
        course.questions.filter(q => !q.sectionId).map(q => <p key={q.id}><strong>{q.prompt}</strong><br />Réponse · {q.options[e.answers[q.id]] ?? "Non renseignée"}</p>)}
    </section>;
  }) : <EmptyState title="Aucun travail" description="Aucun cours attribué pour cet étudiant." />}</div>;
}

const rubricCriteria = [
  ["subject_mastery", "Maîtrise du sujet"],
  ["methodology", "Méthodologie"],
  ["clarity", "Clarté de la présentation"],
  ["sources", "Qualité des sources"],
] as const;
function RubricGrade({ entry }: { entry: Enrollment }) {
  const { mutate } = useDemo();
  const submission = entry.submission;
  const [scores, setScores] = useState<Record<string, number>>(() => Object.fromEntries(rubricCriteria.map(([key]) => [key, submission?.rubricScores?.[key] ?? 0])));
  const [feedback, setFeedback] = useState(submission?.feedback ?? "");
  const [busy, setBusy] = useState(false);
  const total = Object.values(scores).reduce((sum, score) => sum + score, 0);
  if (!submission) return null;
  const currentSubmission = submission;
  async function save() {
    if (busy || !currentSubmission.files.length) return;
    setBusy(true);
    const saved = await mutate(d => {
      const item = d.enrollments.find(row => row.id === entry.id);
      if (!item?.submission) return;
      item.submission.rubricScores = scores;
      item.submission.grade = total;
      item.submission.feedback = feedback.trim();
      item.submission.gradedAt = new Date().toISOString();
      item.score = total;
    }, "Évaluation enregistrée avec le barème.");
    setBusy(false);
    if (!saved) return;
  }
  return <section className="rubric-card"><div className="panel-heading"><h4>Barème de correction</h4><strong>{total} / 20</strong></div><p className="muted">Notez chaque critère de 0 à 5. La note finale est calculée et enregistrée avec votre appréciation.</p>
    <div className="rubric-grid">{rubricCriteria.map(([key, label]) => <Field key={key} label={`${label} · ${scores[key] ?? 0}/5`}><input aria-label={label} type="range" min="0" max="5" step="0.5" value={scores[key] ?? 0} onChange={event => setScores(old => ({ ...old, [key]: Number(event.target.value) }))} /></Field>)}</div>
    <Field label="Retour à l’étudiant"><textarea maxLength={5000} rows={3} value={feedback} onChange={event => setFeedback(event.target.value)} placeholder="Points réussis et pistes de progression" /></Field>
    {submission.grade !== undefined && <p className="muted">Dernière correction : {submission.grade}/20{submission.gradedAt ? ` · ${new Date(submission.gradedAt).toLocaleString("fr-FR")}` : ""}</p>}
    <button className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={() => void save()}>{busy ? "Enregistrement…" : "Enregistrer la correction"}</button>
  </section>;
}

export function EssaySubmission({ course, entry, sessionId, duration, closes }: { course: Course; entry: Enrollment; sessionId: string; duration: number; closes: string }) {
  const { mutate } = useDemo();
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fallbackStart] = useState(() => Date.now());
  const deadline = entry.dueAt ? new Date(entry.dueAt).getTime() : Math.min((entry.startedAt ?? fallbackStart) + duration * 60_000, new Date(closes).getTime() || Infinity);
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const entryId = entry.id;
  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) {
        mutate(d => {
          const e = d.enrollments.find(x => x.id === entryId)!;
          e.status = "Expiré"; e.submittedAt = new Date().toISOString(); delete e.score;
        }, "La période de remise est terminée.");
        router.push("/etudiant/session/" + sessionId);
      }
    };
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, entryId, mutate, router, sessionId]);
  const exercise = course.exercise;
  if (exercise?.type !== "EXPOSE") return null;
  function add(next: File[]) {
    const issue = next.map(f => fileError(f, submissionPolicy)).find(Boolean);
    if (issue) { setError(issue); return; }
    if (files.length + next.length > submissionPolicy.maxFiles) { setError("Cinq fichiers maximum."); return; }
    setFiles(old => [...old, ...next]); setError("");
  }
  async function submit() {
    if (!files.length || busy) return;
    if (Date.now() >= deadline) { setError("Le temps de remise est écoulé."); return; }
    setBusy(true); setConfirm(false);
    try {
      const resources: Resource[] = [];
      for (const file of files) {
        const key = uid("remise");
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const path = `${course.id}/${entry.studentId}/${key}-${safeName}`;
        await saveDemoFile("student-submissions", path, file);
        resources.push({ id: key, fileKey: path, bucket: "student-submissions", name: file.name, type: file.type, size: file.size });
      }
      const saved = await mutate(d => {
        const e = d.enrollments.find(x => x.id === entry.id)!;
        e.status = "Soumis"; e.submittedAt = new Date().toISOString();
        e.submission = { files: resources, comment: comment.trim() }; delete e.score;
      }, "Travail remis.");
      if (!saved) throw new Error("La remise n’a pas été enregistrée.");
      router.push("/etudiant/session/" + sessionId);
    } catch { setError("Impossible d’enregistrer les fichiers."); }
    finally { setBusy(false); }
  }
  return <><PageHeader eyebrow="Travail à rendre" title={exercise.title} description={course.title} />
    <section className="panel content-panel stack"><span className="timer">Temps restant · {Math.floor(remaining / 60)} min {String(remaining % 60).padStart(2, "0")} s</span>
      <p className="muted">Durée prévue · {duration} minutes · Date limite · {new Date(closes).toLocaleString("fr-FR")}</p>
      <h2>Consigne</h2><p className="preserve-lines">{exercise.instructions}</p>
      {exercise.format && <div className="note-box"><p className="preserve-lines">{exercise.format}</p></div>}
      <h2>Remettre mon travail</h2>
      <FileDrop accept={submissionPolicy.accept} hint={submissionPolicy.label} multiple onFile={add} />
      {files.map((f, i) => <div className="resource-row" key={i}><FileText size={19} /><span><strong>{f.name}</strong><small>{f.type} · {fileSize(f.size)}</small></span>
        <button className="btn btn-outline" onClick={() => setFiles(old => old.filter((_, j) => j !== i))}>Retirer</button></div>)}
      <Field label="Commentaire facultatif"><textarea rows={4} value={comment} onChange={e => setComment(e.target.value)} /></Field>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="form-actions"><button className="btn btn-primary" disabled={!files.length || busy} aria-busy={busy} onClick={() => setConfirm(true)}>{busy ? "Enregistrement…" : "Remettre mon travail"}</button></div>
    </section>
    {confirm && <Confirm title="Confirmer la remise ?" description={"Vous allez remettre " + files.length + " fichier(s)."} onClose={() => setConfirm(false)} onConfirm={() => void submit()} />}
  </>;
}
