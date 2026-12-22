"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDemo } from "@/lib/demo-store";
import { classNames, courseName, formatDate, visibleSessions } from "@/lib/demo-repository";
import { Missing, Notifications, Preferences, Results, SessionDetail } from "./admin-pages";
import { Dashboard } from "./dashboard";
import { Badge, DataTable, Modal, PageHeader } from "./ui";
import { DocumentViewer } from "./document-viewer";
import { TeacherAvatar } from "./teacher-profile";
import { submissionStatus, WorkDetails } from "./submissions";

type Row = { id: string; [key: string]: string };
function LegacyAssignment({ id }: { id?: string }) {
  const { data, personId } = useDemo();
  const router = useRouter();
  const assignment = data.assignments.find(a => a.id === id && a.teacherId === personId);
  const href = assignment ? "/enseignant/mes-cours/" + assignment.courseId : "/enseignant/mes-cours";
  useEffect(() => { router.replace(href); }, [router, href]);
  return <p role="status">Redirection vers les cours…</p>;
}
export function TeacherPages({ parts }: { parts: string[] }) {
  const { data, personId } = useDemo();
  const [student, setStudent] = useState<string | null>(null);
  const [work, setWork] = useState<string | null>(null);
  const [area, id, sub] = parts;
  const sessions = visibleSessions(data, "TEACHER", personId);
  const courses = data.courses.filter(c => c.teacherId === personId);
  const entries = data.enrollments.filter(e => sessions.some(s => s.id === e.sessionId));
  if (!area) return <Dashboard />;
  if (area === "affectations") return <LegacyAssignment id={id} />;
  if (area === "mes-cours") {
    if (id) {
      const c = courses.find(c => c.id === id);
      if (!c) return <Missing />;
      const courseSessions = sessions.filter(s => s.courseId === c.id);
      const courseEntries = entries.filter(e => courseSessions.some(s => s.id === e.sessionId));
      return <><PageHeader eyebrow="Mes cours" title={c.title} description={c.subject + " · " + c.level} />
        <section className="panel content-panel"><div className="identity-line"><TeacherAvatar person={data.people.find(p => p.id === personId)} /><strong>{data.people.find(p => p.id === personId)?.first} {data.people.find(p => p.id === personId)?.last}</strong></div><p>{c.description}</p>
          {c.sections.map((s, i) => <article className="chapter-preview" key={s.id}><div className="section-kicker">Chapitre {i + 1}</div><h3>{s.title}</h3><p>{s.body}</p></article>)}</section>
        <section className="panel content-panel"><h2>Documents</h2>{c.resources.map(r => <DocumentViewer compact key={r.id} resource={r} />)}</section>
        <section className="panel content-panel stack"><h2>Suivi des étudiants</h2>
          {courseSessions.map(s => <Link key={s.id} className="btn btn-outline" href={"/enseignant/sessions/" + s.id + "/etudiants"}>Ouvrir le suivi du cours</Link>)}
          {courseEntries.length ? courseEntries.map(e => <div className="resource-row" key={e.id}><span><strong>{data.people.find(p => p.id === e.studentId)?.first} {data.people.find(p => p.id === e.studentId)?.last}</strong>
            <small>{submissionStatus(e, c)}{e.submission ? " · " + e.submission.files.length + " fichier(s)" : ""}</small></span>
            <button className="btn btn-outline" onClick={() => setWork(e.id)}>Consulter le travail</button></div>) : <p className="muted">Aucun étudiant inscrit.</p>}
        </section>
        {work && courseEntries.some(e => e.id === work) && <Modal title="Travail de l’étudiant" onClose={() => setWork(null)}><WorkDetails entries={courseEntries.filter(e => e.id === work)} /></Modal>}
      </>;
    }
    const rows: Row[] = courses.map(c => ({ id: c.id, Cours: c.title, Matière: c.subject, Niveau: c.level, Statut: c.status }));
    return <><PageHeader eyebrow="Pédagogie" title="Mes cours" description="Cours qui vous sont attribués." />
      <DataTable<Row> rows={rows} columns={["Cours", "Matière", "Niveau", "Statut"].map(label => ({ label, value: r => r[label], render: label === "Statut" ? r => <Badge>{r[label]}</Badge> : undefined }))}
        filters={["Matière", "Statut"].map(label => ({ label, value: r => r[label] }))} actions={r => <Link className="text-link" href={"/enseignant/mes-cours/" + r.id}>Consulter</Link>} /></>;
  }
  if (area === "sessions" && id) return <SessionDetail id={id} roster={sub === "etudiants"} />;
  if (area === "mes-sessions") {
    const rows: Row[] = sessions.map(s => ({ id: s.id, Cours: courseName(data, s.courseId), Classe: classNames(data, s.classIds), Ouverture: formatDate(s.opens), Statut: s.status }));
    return <><PageHeader eyebrow="Suivi pédagogique" title="Mes sessions" description="Suivez la participation des étudiants de vos cours." />
      <DataTable<Row> rows={rows} columns={["Cours", "Classe", "Ouverture", "Statut"].map(label => ({ label, value: r => r[label], render: label === "Statut" ? r => <Badge>{r[label]}</Badge> : undefined }))}
        filters={["Classe", "Statut"].map(label => ({ label, value: r => r[label] }))} actions={r => <Link className="text-link" href={"/enseignant/sessions/" + r.id}>Consulter</Link>} /></>;
  }
  if (area === "etudiants") {
    const students = new Set(entries.map(e => e.studentId));
    const rows: Row[] = data.people.filter(p => students.has(p.id)).map(p => ({ id: p.id, Matricule: p.code, Nom: p.first + " " + p.last, Formation: classNames(data, [p.classId ?? ""]) }));
    return <><PageHeader eyebrow="Suivi pédagogique" title="Mes étudiants" description="Étudiants inscrits à vos cours." />
      <DataTable<Row> rows={rows} columns={["Matricule", "Nom", "Formation"].map(label => ({ label, value: r => r[label] }))}
        filters={[{ label: "Formation", value: r => r.Formation }]} actions={r => <button className="btn btn-outline" onClick={() => setStudent(r.id)}>Voir les travaux</button>} />
      {student && <Modal title={"Travaux · " + rows.find(r => r.id === student)?.Nom} onClose={() => setStudent(null)}>
        <WorkDetails entries={entries.filter(e => e.studentId === student)} /></Modal>}
    </>;
  }
  if (area === "resultats") return <Results />;
  if (area === "notifications") return <Notifications />;
  if (area === "profil") return <Preferences profile />;
  return <Missing />;
}
