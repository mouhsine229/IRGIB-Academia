"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ClipboardList, ListChecks, Plus, Trash2 } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { addNotice, enrollExistingCourses, publishSession, uid } from "@/lib/demo-repository";
import { saveDemoFile } from "@/lib/demo-files";
import { fileError, supportPolicy } from "@/lib/file-policy";
import { programCycles, programs, programYears } from "@/lib/programs";
import type { Course, CourseSession, Cycle, Question, Resource } from "@/lib/types";
import { LinkShare } from "./demo-forms";
import { DocumentViewer } from "./document-viewer";
import { FileDrop, TeacherAvatar } from "./teacher-profile";
import { Confirm, Field, Modal, PageHeader } from "./ui";

const steps = ["Informations", "Support pédagogique", "Type d’exercice", "Questions / Consigne", "Vérification"];
function chapterLines(value: string) {
  return value.split("\n").flatMap(line => {
    const match = line.trim().match(/^(\d{1,2}:)?(\d{1,2}):(\d{2})\s+(.+)$/);
    if (!match) return [];
    const start = (match[1] ? Number(match[1].slice(0, -1)) * 3600 : 0) + Number(match[2]) * 60 + Number(match[3]);
    return [{ title: match[4].trim(), start }];
  }).sort((a, b) => a.start - b.start);
}
const newQuestion = (): Question => ({ id: uid("question"), kind: "QCM", prompt: "", options: ["", ""], answer: -1, feedback: "", points: 1 });
function questionError(q: Question) {
  if (!q.prompt.trim()) return "Saisissez un énoncé.";
  if (q.options.length < 2 || q.options.length > 8 || q.options.some(o => !o.trim())) return "Renseignez de deux à huit réponses.";
  if (new Set(q.options.map(o => o.trim().toLowerCase())).size !== q.options.length) return "Les réponses doivent être distinctes.";
  if (q.kind === "TRUE_FALSE" && (q.options[0] !== "Vrai" || q.options[1] !== "Faux" || q.options.length !== 2)) return "Les choix doivent être Vrai et Faux.";
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) return "Indiquez la bonne réponse.";
  if (!Number.isFinite(q.points ?? 1) || (q.points ?? 1) <= 0 || (q.points ?? 1) > 100) return "Le barème doit être supérieur à 0 et inférieur ou égal à 100.";
  return "";
}

export function CourseEditor({ id }: { id?: string }) {
  const { data, mutate } = useDemo();
  const router = useRouter();
  const original = data.courses.find(c => c.id === id);
  const existing = data.sessions.find(s => s.courseId === id);
  const originalAssignment = data.assignments.find(a => a.courseId === id);
  const publicationIds = useRef({
    courseId: id ?? uid("course"),
    sessionId: existing?.id ?? uid("session"),
    assignmentId: originalAssignment?.id ?? uid("assignment"),
  });
  const publicationLock = useRef(false);
  const uploadedResource = useRef<{ file: File; resource: Resource } | null>(null);
  const target = data.classes.find(c => existing?.classIds.includes(c.id));
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState(original?.title ?? "");
  const [description, setDescription] = useState(original?.description ?? "");
  const [program, setProgram] = useState(original?.program ?? target?.program ?? "");
  const [cycle, setCycle] = useState<Cycle | "">(original?.cycle ?? target?.cycle ?? "");
  const [year, setYear] = useState(original?.yearLevel ?? target?.yearLevel ?? 0);
  const [teacher, setTeacher] = useState(original?.teacherId ?? "");
  const [programOpen, setProgramOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState("");
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  const [savedFile, setSavedFile] = useState<Resource | undefined>(original?.resources[0]);
  const [transcript, setTranscript] = useState(original?.resources[0]?.transcript ?? "");
  const [chapterText, setChapterText] = useState((original?.resources[0]?.chapters ?? []).map(chapter => `${String(Math.floor(chapter.start / 60)).padStart(2, "0")}:${String(Math.floor(chapter.start % 60)).padStart(2, "0")} ${chapter.title}`).join("\n"));
  const [type, setType] = useState<"QCM" | "EXPOSE" | "">(original?.exercise?.type ?? (original?.questions.length ? "QCM" : ""));
  const [questions, setQuestions] = useState<Question[]>(original?.questions.filter(q => !q.sectionId) ?? []);
  const [index, setIndex] = useState(0);
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);
  const [essayTitle, setEssayTitle] = useState(original?.exercise?.type === "EXPOSE" ? original.exercise.title : "");
  const [instructions, setInstructions] = useState(original?.exercise?.type === "EXPOSE" ? original.exercise.instructions : "");
  const [format, setFormat] = useState(original?.exercise?.type === "EXPOSE" ? original.exercise.format ?? "" : "");
  const [duration, setDuration] = useState(existing?.duration ?? 60);
  const [opens, setOpens] = useState(existing?.opens ?? new Date().toISOString().slice(0, 16));
  const [closes, setCloses] = useState(existing?.closes ?? "2099-12-31T23:59");
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [publishStage, setPublishStage] = useState("");
  const [success, setSuccess] = useState<CourseSession | null>(null);
  const teacherPerson = data.people.find(p => p.id === teacher);
  const targetGroup = data.classes.find(c => c.program === program && c.cycle === cycle && c.yearLevel === year);
  const audience = targetGroup ? data.people.filter(p => p.role === "STUDENT" && p.active && p.classId === targetGroup.id).length : 0;
  const q = questions[index];
  function go(next: number) { setStep(next); setError(""); setAttempted(false); }
  function chooseProgram(p: string) {
    if (p !== program) { setProgram(p); setCycle(""); setYear(0); }
    setProgramOpen(false); setError("");
  }
  function selectFile(files: File[]) {
    if (!files[0]) return;
    const issue = fileError(files[0], supportPolicy);
    if (issue) { setError(issue); return; }
    uploadedResource.current = null;
    setFile(files[0]); setFileUrl(URL.createObjectURL(files[0])); setError("");
  }
  function updateQuestion(patch: Partial<Question>) {
    setQuestions(old => old.map((item, i) => i === index ? { ...item, ...patch } : item));
  }
  function addQuestion() {
    setQuestions(old => [...old, newQuestion()]); setIndex(questions.length); setAttempted(false); setError("");
  }
  function validate(s: number) {
    if (s === 0) {
      if (!title.trim()) return "Saisissez le titre du cours.";
      if (!program || !cycle || !year || !targetGroup) return "Sélectionnez une filière, un cycle et une année disponibles.";
      if (!teacherPerson?.active) return "Choisissez un enseignant responsable.";
      if (!Number.isInteger(duration) || duration < 1 || duration > 10080) return "La durée doit être comprise entre 1 et 10 080 minutes.";
      if (!opens || !closes || closes <= opens) return "La clôture doit suivre l’ouverture.";
    }
    if (s === 1 && !file && !savedFile) return "Ajoutez un support pédagogique avant de continuer.";
    if (s === 2 && !type) return "Choisissez un type d’exercice.";
    if (s === 3 && type === "QCM") {
      if (!questions.length) return "Ajoutez au moins une question.";
      const bad = questions.findIndex(item => !!questionError(item));
      if (bad >= 0) { setIndex(bad); return "Question " + (bad + 1) + " · " + questionError(questions[bad]); }
    }
    if (s === 3 && type === "EXPOSE" && (!essayTitle.trim() || !instructions.trim())) return "Renseignez le titre et la consigne de l’exposé.";
    return "";
  }
  function next() {
    setAttempted(true);
    const issue = validate(step);
    if (issue) { setError(issue); return; }
    go(step + 1);
  }
  async function publish() {
    if (publicationLock.current) return;
    for (let s = 0; s < 4; s++) {
      const issue = validate(s);
      if (issue) { setStep(s); setAttempted(true); setError(issue); return; }
    }
    if (!targetGroup || !cycle || !type) return;
    publicationLock.current = true;
    setBusy(true); setError(""); setPublishStage(file && uploadedResource.current?.file !== file ? "Téléversement du support…" : "Enregistrement du cours et de l’exercice…");
    let stage: "support" | "course" = "support";
    try {
      const courseId = publicationIds.current.courseId;
      let resource = savedFile;
      if (file) {
        if (uploadedResource.current?.file !== file) {
          const key = uid("document");
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
          const path = `${courseId}/${key}-${safeName}`;
          await saveDemoFile("course-materials", path, file);
          uploadedResource.current = { file, resource: { id: key, fileKey: path, bucket: "course-materials", name: file.name, type: file.type, size: file.size } };
        }
        resource = uploadedResource.current.resource;
      }
      if (resource?.type.startsWith("video/")) resource = { ...resource, transcript: transcript.trim(), chapters: chapterLines(chapterText) };
      const course: Course = {
        ...(original ?? { semester: "Semestre 1", year: targetGroup.year }),
        id: courseId, title: title.trim(), description: description.trim(), subject: program,
        level: cycle + " " + year, cycle, program, yearLevel: year, teacherId: teacher,
        status: "Publié", delivery: "Document", sections: [], resources: resource ? [resource] : [],
        questions: type === "QCM" ? questions.map(item => ({ ...item, prompt: item.prompt.trim(), options: item.options.map(o => o.trim()) })) : [],
        exercise: type === "QCM" ? { type: "QCM" } : { type: "EXPOSE", title: essayTitle.trim(), instructions: instructions.trim(), format: format.trim() },
        updated: new Date().toISOString(),
      };
      const session: CourseSession = existing ? { ...existing, teacherId: teacher, classIds: [targetGroup.id], duration, opens, closes }
        : { id: publicationIds.current.sessionId, courseId, teacherId: teacher, classIds: [targetGroup.id], duration, opens, closes, attempts: 1, status: "Ouverte", token: publicationIds.current.sessionId };
      stage = "course";
      setPublishStage("Enregistrement du cours et de l’exercice…");
      const saved = await mutate(d => {
        const pos = d.courses.findIndex(c => c.id === courseId);
        if (pos >= 0) d.courses[pos] = course; else d.courses.unshift(course);
        const assignment = d.assignments.find(a => a.courseId === courseId);
        if (assignment) { assignment.teacherId = teacher; assignment.classIds = [targetGroup.id]; }
        else d.assignments.unshift({ id: publicationIds.current.assignmentId, courseId, teacherId: teacher, classIds: [targetGroup.id], status: "Acceptée", note: "", history: [] });
        if (existing) {
          d.sessions = d.sessions.map(s => s.id === session.id ? session : s);
          if (existing.teacherId !== teacher) addNotice(d, teacher, "Nouveau cours attribué", course.title, "/enseignant/mes-cours/" + courseId, "Sessions");
          d.enrollments = d.enrollments.filter(e => e.sessionId !== session.id || d.people.some(p => p.id === e.studentId && p.classId === targetGroup.id));
          d.people.filter(p => p.role === "STUDENT" && p.registered !== false && p.classId === targetGroup.id).forEach(p => enrollExistingCourses(d, p.id));
        } else publishSession(d, session);
      }, id ? "Cours modifié." : "Cours publié.", { optimistic: true });
      if (!saved) throw new Error("Le cours n’a pas pu être enregistré dans la base.");
      setSuccess(session);
    } catch (reason) {
      setError(stage === "support"
        ? reason instanceof Error ? reason.message : "Impossible de téléverser le support."
        : "L’enregistrement du cours a échoué. Consultez le message de notification pour connaître la cause.");
    }
    finally { publicationLock.current = false; setBusy(false); setPublishStage(""); }
  }
  if (id && !original) return <PageHeader title="Cours introuvable" />;
  return <>
    <PageHeader eyebrow="Catalogue pédagogique" title={id ? "Modifier le cours" : "Nouveau cours"} description="Préparez le support, l’attribution et l’exercice dans un seul parcours." />
    <div className="wizard-steps" aria-label="Étapes de création">{steps.map((label, i) =>
      <button type="button" key={label} className={i === step ? "current" : i < step ? "done" : ""} disabled={i > step}
        aria-label={"Étape " + (i + 1) + " · " + label} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
        <span>{i < step ? <Check size={16} /> : i + 1}</span><strong>{label}</strong><small>{i === step ? "En cours" : i < step ? "Terminé" : "À faire"}</small>
      </button>)}</div>
    <section className="panel wizard-panel" key={step}>
      <div className="section-kicker">Étape {step + 1} sur 5</div><h2>{steps[step]}</h2>
      {step === 0 && <div className="stack">
        <Field label="Titre du cours" error={attempted && !title.trim() ? "Titre obligatoire." : undefined}><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Saisir le titre du cours" /></Field>
        <div className="field"><span>Filière</span><button type="button" className="btn btn-outline selector-button" onClick={() => setProgramOpen(true)}>{program || "Choisir une filière"}</button></div>
        <div className="form-grid">
          <Field label="Cycle d’étude"><select disabled={!program} value={cycle} onChange={e => { setCycle(e.target.value as Cycle | ""); setYear(0); }}>
            <option value="">Choisir un cycle</option>{(program ? programCycles(program) : []).map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Année d’étude"><select disabled={!cycle} value={year || ""} onChange={e => setYear(Number(e.target.value))}>
            <option value="">Choisir une année</option>{(cycle ? programYears(program, cycle) : []).map(n => <option key={n} value={n}>{cycle} {n}</option>)}</select></Field>
        </div>
        {program && !programCycles(program).length && <p className="field-error" role="status">Aucun cycle configuré pour cette filière.</p>}
        {program && cycle && !programYears(program, cycle).length && <p className="field-error" role="status">Aucune année configurée pour ce cycle.</p>}
        {program && cycle && year > 0 && !targetGroup && <p className="field-error" role="status">Aucune formation ne correspond à cette combinaison.</p>}
        {targetGroup && <p className="note-box" role="status">{audience ? audience + " étudiant(s) correspondent à cette formation." : "Aucun étudiant ne correspond actuellement à cette formation. Les futurs inscrits pourront retrouver le cours."}</p>}
        <fieldset className="teacher-picker"><legend>Enseignant responsable</legend><div className="teacher-options">
          {data.people.filter(p => p.role === "TEACHER" && p.active).map(p => <label className={teacher === p.id ? "chosen" : ""} key={p.id}>
            <input type="radio" name="teacher" checked={teacher === p.id} onChange={() => setTeacher(p.id)} />
            <TeacherAvatar person={p} /><span><strong>{p.first} {p.last}</strong><small>{p.photo ? p.code : "Photo à ajouter · " + p.code}</small></span>
          </label>)}</div></fieldset>
        <Field label="Description facultative"><textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} /></Field>
        <div className="form-grid">
          <Field label="Durée en minutes"><input type="number" min={1} max={10080} value={duration} onChange={e => setDuration(Number(e.target.value))} /></Field>
          <Field label="Ouverture"><input type="datetime-local" value={opens} onChange={e => setOpens(e.target.value)} /></Field>
          <Field label="Clôture"><input type="datetime-local" value={closes} onChange={e => setCloses(e.target.value)} /></Field>
        </div>
      </div>}
      {step === 1 && <div className="stack"><p>Ajoutez le support que les étudiants consulteront avant l’exercice, en document ou en vidéo.</p>
        <FileDrop accept={supportPolicy.accept} hint={supportPolicy.label} onFile={selectFile} />
        {file && fileUrl && <DocumentViewer compact key={fileUrl} resource={{ id: "preview", name: file.name, type: file.type, size: file.size, preview: fileUrl }} />}
        {!file && savedFile && <DocumentViewer compact resource={savedFile} />}
        {(file?.type.startsWith("video/") || !file && savedFile?.type.startsWith("video/")) && <div className="video-editor-meta"><p className="muted">Les chapitres facilitent la navigation sans contourner la validation de visionnage. Une vidéo reste validée uniquement après le seuil de lecture à vitesse 1×.</p>
          <Field label="Chapitres vidéo · un par ligne, au format mm:ss Titre"><textarea rows={4} value={chapterText} onChange={event => setChapterText(event.target.value)} placeholder={"00:00 Introduction\n04:25 Notions principales"} /></Field>
          <Field label="Transcription de la vidéo"><textarea rows={7} maxLength={50000} value={transcript} onChange={event => setTranscript(event.target.value)} placeholder="Collez ici la transcription pour faciliter la consultation et l’accessibilité." /></Field>
        </div>}
        {(file || savedFile) && <button className="btn btn-outline" onClick={() => { setFile(null); setFileUrl(""); setSavedFile(undefined); }}>Supprimer</button>}
      </div>}
      {step === 2 && <div className="exercise-cards">
        {([{ value: "QCM", title: "Questionnaire / QCM", text: "Questions à choix unique ou Vrai/Faux avec correction automatique.", icon: ListChecks },
          { value: "EXPOSE", title: "Exposé / Travail à rendre", text: "Consigne et dépôt de fichiers à consulter par l’enseignant.", icon: ClipboardList }] as const).map(({ value, title: label, text, icon: Icon }) =>
          <button type="button" key={value} className={type === value ? "chosen" : ""} aria-pressed={type === value} onClick={() => { setType(value); setError(""); }}>
            <Icon size={26} /><strong>{label}</strong><span>{text}</span></button>)}
      </div>}
      {step === 3 && type === "QCM" && <div className="question-editor">
        <aside><strong>{questions.length} question(s)</strong>{questions.map((item, i) => <button type="button" className={i === index ? "selected" : ""} key={item.id} onClick={() => { setIndex(i); setAttempted(false); setError(""); }}>Question {i + 1}{item.prompt ? " · " + item.prompt.slice(0, 28) : ""}</button>)}
          <button type="button" className="btn btn-outline" onClick={addQuestion}><Plus size={16} /> Ajouter une question</button></aside>
        {q ? <div className="stack"><div className="panel-heading"><h3>Question {index + 1} sur {questions.length}</h3>
          <button className="btn btn-ghost" onClick={() => setRemoveIndex(index)}><Trash2 size={16} /> Supprimer</button></div>
          <Field label="Type de question"><select value={q.kind ?? "QCM"} onChange={e => {
            const kind = e.target.value as "QCM" | "TRUE_FALSE";
            updateQuestion({ kind, options: kind === "TRUE_FALSE" ? ["Vrai", "Faux"] : ["", ""], answer: -1 });
          }}><option value="QCM">QCM à choix unique</option><option value="TRUE_FALSE">Vrai/Faux</option></select></Field>
          <Field label="Énoncé" error={attempted && !q.prompt.trim() ? "Énoncé obligatoire." : undefined}><textarea rows={3} value={q.prompt} onChange={e => updateQuestion({ prompt: e.target.value })} /></Field>
          <fieldset className="answer-editor"><legend>Réponses proposées · cochez la bonne réponse</legend>
            {q.options.map((option, i) => <div className="answer-row" key={i}>
              <input type="radio" name={"correct-" + q.id} aria-label={"Bonne réponse " + (i + 1)} checked={q.answer === i} onChange={() => updateQuestion({ answer: i })} />
              <input aria-label={"Réponse " + (i + 1)} value={option} readOnly={q.kind === "TRUE_FALSE"} onChange={e => updateQuestion({ options: q.options.map((o, j) => j === i ? e.target.value : o) })} />
              {q.kind !== "TRUE_FALSE" && q.options.length > 2 && <button className="icon-btn" aria-label={"Supprimer la réponse " + (i + 1)} onClick={() => {
                updateQuestion({ options: q.options.filter((_, j) => i !== j), answer: q.answer === i ? -1 : q.answer > i ? q.answer - 1 : q.answer });
              }}><Trash2 size={15} /></button>}
            </div>)}
            {q.kind !== "TRUE_FALSE" && q.options.length < 8 && <button className="btn btn-outline" onClick={() => updateQuestion({ options: [...q.options, ""] })}><Plus size={16} /> Ajouter une réponse</button>}
          </fieldset>
          <Field label="Barème"><input type="number" min="0.01" max="100" step="any" value={q.points ?? 1} onChange={e => updateQuestion({ points: Number(e.target.value) })} /></Field>
        </div> : <div className="empty-state"><p>Aucune question. Ajoutez une première question.</p><button className="btn btn-primary" onClick={addQuestion}>Ajouter une question</button></div>}
      </div>}
      {step === 3 && type === "EXPOSE" && <div className="stack">
        <Field label="Titre de l’activité" error={attempted && !essayTitle.trim() ? "Titre obligatoire." : undefined}><input value={essayTitle} onChange={e => setEssayTitle(e.target.value)} /></Field>
        <Field label="Consigne" error={attempted && !instructions.trim() ? "Consigne obligatoire." : undefined}><textarea rows={7} value={instructions} onChange={e => setInstructions(e.target.value)} /></Field>
        <Field label="Présentation ou format attendu, facultatif"><textarea rows={3} value={format} onChange={e => setFormat(e.target.value)} /></Field>
        <div className="note-box"><div><strong>Aperçu étudiant · {essayTitle || "Titre de l’activité"}</strong><p className="preserve-lines">{instructions || "La consigne apparaîtra ici."}</p>{format && <p className="preserve-lines">{format}</p>}</div></div>
      </div>}
      {step === 4 && <div className="recap-list">
        <Recap label="Cours et public" edit={() => go(0)}><strong>{title}</strong><p>{program} · {cycle} {year}</p>
          <div className="identity-line"><TeacherAvatar person={teacherPerson} /><span>{teacherPerson?.first} {teacherPerson?.last}</span></div>
          <p>{duration} minutes · {opens.replace("T", " à ")} au {closes.replace("T", " à ")}</p></Recap>
        <Recap label="Support pédagogique" edit={() => go(1)}><p>{file?.name ?? savedFile?.name}</p></Recap>
        <Recap label="Type d’exercice" edit={() => go(2)}><p>{type === "QCM" ? "Questionnaire / QCM" : "Exposé / Travail à rendre"}</p></Recap>
        <Recap label="Configuration" edit={() => go(3)}>{type === "QCM" ? <p>{questions.length} question(s)</p> : <><strong>{essayTitle}</strong><p className="preserve-lines">{instructions}</p>{format && <p>{format}</p>}</>}</Recap>
      </div>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="wizard-actions">
        {step > 0 ? <button className="btn btn-outline" onClick={() => go(step - 1)}><ArrowLeft size={16} /> Précédent</button>
          : <button className="btn btn-outline" onClick={() => router.push("/admin/cours")}>Retour aux cours</button>}
        {step < 4 ? <button className="btn btn-primary" onClick={next}>Continuer <ArrowRight size={16} /></button>
          : <button className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={() => void publish()}>{busy ? publishStage || "Enregistrement du cours…" : "Publier le cours"} {!busy && <Check size={16} />}</button>}
      </div>
    </section>
    {programOpen && <Modal title="Choisir une filière" description="Sélectionnez la filière destinataire du cours." onClose={() => setProgramOpen(false)}>
      <div className="program-list">{programs.map(p => <button key={p} className={p === program ? "chosen" : ""} onClick={() => chooseProgram(p)}>{p}{p === program && <Check size={16} />}</button>)}</div>
    </Modal>}
    {removeIndex !== null && <Confirm title="Supprimer cette question ?" description={"La question " + (removeIndex + 1) + " sera retirée."}
      onClose={() => setRemoveIndex(null)} onConfirm={() => { setQuestions(old => old.filter((_, i) => i !== removeIndex)); setIndex(Math.max(0, Math.min(removeIndex, questions.length - 2))); setAttempted(false); }} />}
    {success && <Modal title="Cours publié" onClose={() => router.push("/admin/cours/" + success.courseId)}>
      <p>Le cours est attribué à l’enseignant. {audience ? audience + " étudiant(s) sont inscrits à cette formation." : "Aucun étudiant ne correspond encore à cette formation."}</p><LinkShare token={success.token} />
      <div className="form-actions"><button className="btn btn-primary" onClick={() => router.push("/admin/cours/" + success.courseId)}>Voir le cours</button></div>
    </Modal>}
  </>;
}
function Recap({ label, edit, children }: { label: string; edit: () => void; children: React.ReactNode }) {
  return <section className="recap-block"><div className="panel-heading"><h3>{label}</h3><button className="btn btn-ghost" onClick={edit}>Modifier</button></div>{children}</section>;
}
