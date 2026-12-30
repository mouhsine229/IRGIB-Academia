"use client";

import Link from "next/link";
import { ClipboardCheck, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDemo } from "@/lib/demo-store";
import { classNames, courseName, formatDate, visibleSessions } from "@/lib/demo-repository";
import { Missing, Notifications, Preferences, Results, SessionDetail } from "./admin-pages";
import { Dashboard } from "./dashboard";
import { Badge, DataTable, EmptyState, Modal, PageHeader } from "./ui";
import { DocumentViewer } from "./document-viewer";
import { TeacherAvatar } from "./teacher-profile";
import { submissionStatus, WorkDetails } from "./submissions";
import { AgendaPage, ReportsPage } from "./insight-pages";
import { CourseDiscussions } from "./course-discussions";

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
  if (area === "agenda") return <AgendaPage role="TEACHER" />;
  if (area === "rapports") return <ReportsPage role="TEACHER" />;
  if (area === "discussions") return <CourseDiscussions />;
  if (area === "affectations") return <LegacyAssignment id={id} />;
  if (area === "corrections") {
    const submissions = entries.flatMap(entry => {
      const session = sessions.find(item => item.id === entry.sessionId);
      const course = data.courses.find(item => item.id === session?.courseId);
      if (!session || course?.exercise?.type !== "EXPOSE" || entry.status !== "Soumis" || !entry.submission) return [];
      return [{ entry, session, course }];
    }).sort((a, b) => (b.entry.submittedAt ?? "").localeCompare(a.entry.submittedAt ?? ""));
    const waiting = submissions.filter(({ entry }) => entry.submission?.grade === undefined);
    const corrected = submissions.filter(({ entry }) => entry.submission?.grade !== undefined);
    const automatic = entries.filter(entry => {
      if (entry.status !== "Soumis" || entry.score === undefined) return false;
      const session = sessions.find(item => item.id === entry.sessionId);
      return data.courses.find(course => course.id === session?.courseId)?.exercise?.type === "QCM";
    }).length;
    const selected = submissions.find(({ entry }) => entry.id === work)?.entry;
    const rows: Row[] = waiting.map(({ entry, session, course }) => {
      const person = data.people.find(item => item.id === entry.studentId);
      return { id: entry.id, Cours: course.title, Étudiant: `${person?.first ?? ""} ${person?.last ?? ""}`.trim(), Formation: classNames(data, session.classIds), Remise: entry.submittedAt ? formatDate(entry.submittedAt) : "Date indisponible" };
    });
    return <>
      <PageHeader eyebrow="Évaluations et travaux" title="À corriger" description="Corrigez ici les exposés et travaux remis. Les QCM sont notés automatiquement ; leurs scores sont consultables dans Résultats." />
      <section className="summary-grid" aria-label="État des corrections">
        <article className="summary-card"><small>Travaux en attente</small><strong>{waiting.length}</strong></article>
        <article className="summary-card"><small>Travaux corrigés</small><strong>{corrected.length}</strong></article>
        <Link className="summary-card" href="/enseignant/resultats"><small>QCM notés automatiquement</small><strong>{automatic}</strong></Link>
      </section>
      <section className="panel content-panel stack">
        <div className="panel-heading"><div><div className="section-kicker">File de correction</div><h2>Travaux à examiner</h2></div><ClipboardCheck size={22} aria-hidden="true" /></div>
        {rows.length ? <DataTable<Row> rows={rows} columns={[{ label: "Cours", value: row => row.Cours }, { label: "Étudiant", value: row => row.Étudiant }, { label: "Formation", value: row => row.Formation }, { label: "Remis le", value: row => row.Remise }]} actions={row => <button className="btn btn-primary" onClick={() => setWork(row.id)}><FileText size={16} /> Corriger</button>} />
          : <EmptyState title="Aucun travail à corriger" description="Les exposés et travaux remis par les étudiants de vos cours apparaîtront ici." />}
      </section>
      <section className="panel content-panel stack">
        <div className="panel-heading"><div><div className="section-kicker">Historique</div><h2>Corrections enregistrées</h2></div></div>
        {corrected.length ? corrected.map(({ entry, course }) => {
          const person = data.people.find(item => item.id === entry.studentId);
          return <article className="resource-row" key={entry.id}><FileText size={19} aria-hidden="true" /><span><strong>{course.title}</strong><small>{person?.first} {person?.last} · Note {entry.submission?.grade}/20</small></span><button className="btn btn-outline" onClick={() => setWork(entry.id)}>Consulter</button></article>;
        }) : <p className="muted">Aucune correction enregistrée pour le moment.</p>}
      </section>
      {selected && <Modal title="Correction du travail" onClose={() => setWork(null)}><WorkDetails entries={[selected]} /></Modal>}
    </>;
  }
  if (area === "mes-cours") {
    if (id) {
      const c = courses.find(c => c.id === id);
      if (!c) return <Missing />;
      const courseSessions = sessions.filter(s => s.courseId === c.id);
      const courseEntries = entries.filter(e => courseSessions.some(s => s.id === e.sessionId));
      return <><PageHeader eyebrow="Cours et supports" title={c.title} description={c.subject + " · " + c.level + " · Supports, sessions et activité des étudiants."} />
        <section className="panel content-panel"><div className="identity-line"><TeacherAvatar person={data.people.find(p => p.id === personId)} /><strong>{data.people.find(p => p.id === personId)?.first} {data.people.find(p => p.id === personId)?.last}</strong></div><p>{c.description}</p>
          {c.sections.map((s, i) => <article className="chapter-preview" key={s.id}><div className="section-kicker">Chapitre {i + 1}</div><h3>{s.title}</h3><p>{s.body}</p></article>)}</section>
        <section className="panel content-panel"><h2>Documents</h2>{c.resources.map(r => <DocumentViewer compact key={r.id} resource={r} />)}</section>
        <section className="panel content-panel stack"><div className="panel-heading"><div><div className="section-kicker">Activité du cours</div><h2>Étudiants et travaux</h2></div><Link className="text-link" href="/enseignant/corrections">Ouvrir la correction <ClipboardCheck size={16} /></Link></div>
          {courseSessions.map(s => <Link key={s.id} className="btn btn-outline" href={"/enseignant/sessions/" + s.id + "/etudiants"}>Ouvrir le suivi du cours</Link>)}
          {courseEntries.length ? courseEntries.map(e => <div className="resource-row" key={e.id}><span><strong>{data.people.find(p => p.id === e.studentId)?.first} {data.people.find(p => p.id === e.studentId)?.last}</strong>
            <small>{submissionStatus(e, c)}{e.submission ? " · " + e.submission.files.length + " fichier(s)" : ""}</small></span>
            <button className="btn btn-outline" onClick={() => setWork(e.id)}>{c.exercise?.type === "EXPOSE" && e.status === "Soumis" && e.submission?.grade === undefined ? "Corriger le travail" : "Consulter le travail"}</button></div>) : <p className="muted">Aucun étudiant inscrit.</p>}
        </section>
        {work && courseEntries.some(e => e.id === work) && <Modal title="Travail de l’étudiant" onClose={() => setWork(null)}><WorkDetails entries={courseEntries.filter(e => e.id === work)} /></Modal>}
      </>;
    }
    const rows: Row[] = courses.map(c => ({ id: c.id, Cours: c.title, Matière: c.subject, Niveau: c.level, Statut: c.status }));
    return <><PageHeader eyebrow="Votre enseignement" title="Cours et supports" description="Ouvrez un cours pour retrouver son contenu, ses documents, ses sessions et l’activité des étudiants." />
      <DataTable<Row> rows={rows} columns={["Cours", "Matière", "Niveau", "Statut"].map(label => ({ label, value: r => r[label], render: label === "Statut" ? r => <Badge>{r[label]}</Badge> : undefined }))}
        filters={["Matière", "Statut"].map(label => ({ label, value: r => r[label] }))} actions={r => <Link className="btn btn-outline" href={"/enseignant/mes-cours/" + r.id}>Ouvrir le cours</Link>} /></>;
  }
  if (area === "sessions" && id) return <SessionDetail id={id} roster={sub === "etudiants"} />;
  if (area === "mes-sessions") {
    const rows: Row[] = sessions.map(s => ({ id: s.id, Cours: courseName(data, s.courseId), Classe: classNames(data, s.classIds), Ouverture: formatDate(s.opens), Statut: s.status }));
    return <><PageHeader eyebrow="Organisation pédagogique" title="Sessions de cours" description="Consultez les périodes d’accès, les classes inscrites et l’avancement de vos cours." />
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
