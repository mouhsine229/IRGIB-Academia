"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, CalendarDays, Download, FileCheck2 } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { classNames, courseName, personName, visibleSessions } from "@/lib/demo-repository";
import type { Role } from "@/lib/types";
import { Badge, EmptyState, PageHeader, Progress } from "./ui";

type Item = { id: string; title: string; when: string; kind: string; href: string; detail: string };
export function AgendaPage({ role }: { role: Role }) {
  const { data, personId } = useDemo();
  const [period, setPeriod] = useState<"À venir" | "Tout">("À venir");
  const [now, setNow] = useState(0);
  useEffect(() => { const timer = window.setTimeout(() => setNow(Date.now()), 0); return () => window.clearTimeout(timer); }, []);
  const sessions = visibleSessions(data, role, personId);
  const items = useMemo(() => {
    const rows: Item[] = sessions.map(session => ({
      id: session.id, title: courseName(data, session.courseId), when: session.opens,
      kind: "Session", href: role === "STUDENT" ? `/etudiant/session/${session.id}` : role === "ADMIN" ? `/admin/sessions/${session.id}` : `/enseignant/sessions/${session.id}`,
      detail: `${classNames(data, session.classIds)} · ${session.duration} min · ${session.status}`,
    }));
    const allowedCourseIds = new Set(sessions.map(session => session.courseId));
    for (const assignment of data.assignments.filter(item => role === "ADMIN" || role === "TEACHER" && item.teacherId === personId || role === "STUDENT" && allowedCourseIds.has(item.courseId))) {
      const session = sessions.find(item => item.courseId === assignment.courseId);
      if (!session) continue;
      rows.push({ id: `assignment-${assignment.id}`, title: `Échéance · ${courseName(data, assignment.courseId)}`, when: session.closes, kind: "Échéance", href: role === "ADMIN" ? `/admin/cours/${assignment.courseId}` : role === "TEACHER" ? `/enseignant/mes-cours/${assignment.courseId}` : `/etudiant/session/${session.id}`, detail: `${assignment.status} · ${classNames(data, assignment.classIds)}` });
    }
    return rows.filter(item => period === "Tout" || !now || new Date(item.when).getTime() >= now - 86_400_000).sort((a, b) => a.when.localeCompare(b.when));
  }, [data, now, personId, period, role, sessions]);
  return <><PageHeader eyebrow="Organisation" title="Agenda pédagogique" description="Sessions et échéances de vos cours, synchronisées avec votre espace." />
    <div className="tabs" role="tablist" aria-label="Période de l’agenda">{(["À venir", "Tout"] as const).map(value => <button key={value} role="tab" aria-selected={period === value} className={period === value ? "selected" : ""} onClick={() => setPeriod(value)}>{value}</button>)}</div>
    <section className="panel content-panel stack" aria-live="polite">{items.map(item => <article className="resource-row" key={item.id}><CalendarDays size={20} aria-hidden="true" /><span><strong>{item.title}</strong><small>{new Date(item.when).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })} · {item.detail}</small></span><Badge>{item.kind}</Badge><Link className="btn btn-outline" href={item.href}>Ouvrir</Link></article>)}
      {!items.length && <EmptyState title="Aucun élément dans cette période" description="Les sessions et échéances apparaîtront ici dès leur publication." />}</section>
  </>;
}

export function ReportsPage({ role }: { role: "ADMIN" | "TEACHER" }) {
  const { data, personId } = useDemo();
  const sessions = visibleSessions(data, role, personId);
  const courses = data.courses.filter(course => role === "ADMIN" || course.teacherId === personId);
  const entries = data.enrollments.filter(enrollment => sessions.some(session => session.id === enrollment.sessionId));
  const submitted = entries.filter(entry => entry.status === "Soumis");
  const graded = submitted.filter(entry => entry.score !== undefined);
  const average = graded.length ? graded.reduce((sum, entry) => sum + (entry.score ?? 0), 0) / graded.length : null;
  const rows = courses.map(course => {
    const courseSessions = sessions.filter(session => session.courseId === course.id);
    const courseEntries = entries.filter(entry => courseSessions.some(session => session.id === entry.sessionId));
    const courseGraded = courseEntries.filter(entry => entry.score !== undefined);
    return { title: course.title, teacher: personName(data, course.teacherId), total: courseEntries.length, submitted: courseEntries.filter(entry => entry.status === "Soumis").length, average: courseGraded.length ? (courseGraded.reduce((sum, entry) => sum + (entry.score ?? 0), 0) / courseGraded.length).toFixed(1) : "—" };
  });
  function exportCsv() {
    const body = ["Cours,Enseignant,Inscrits,Remis,Moyenne / 20", ...rows.map(row => [row.title, row.teacher, row.total, row.submitted, row.average].map(value => `"${String(value).replaceAll('"', '""')}"`).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + body], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "rapport-pedagogique.csv"; anchor.click(); URL.revokeObjectURL(url);
  }
  return <><PageHeader eyebrow="Pilotage pédagogique" title="Rapports" description="Suivi des remises et résultats issus des données accessibles à votre rôle." action={<button className="btn btn-outline" onClick={exportCsv}><Download size={17} /> Exporter le CSV</button>} />
    <div className="summary-grid"><div className="summary-card"><small>Cours suivis</small><strong>{courses.length}</strong></div><div className="summary-card"><small>Travaux remis</small><strong>{submitted.length} / {entries.length}</strong></div><div className="summary-card"><small>Moyenne notée</small><strong>{average === null ? "—" : `${average.toFixed(1)} / 20`}</strong></div></div>
    <section className="panel content-panel stack"><h2><BarChart3 size={20} /> Résultats par cours</h2>{rows.map(row => <article className="chapter-preview" key={row.title}><div className="panel-heading"><h3>{row.title}</h3><span>{row.submitted} remis · moyenne {row.average}/20</span></div><Progress value={row.total ? row.submitted / row.total * 100 : 0} label={`Taux de remise · ${row.total ? Math.round(row.submitted / row.total * 100) : 0} %`} /></article>)}
      {!rows.length && <EmptyState title="Aucun cours à rapporter" description="Les indicateurs se rempliront à partir des cours et sessions autorisés." />}</section>
    <section className="panel content-panel"><h2><FileCheck2 size={20} /> Détail des cours</h2><div className="table-scroll"><table><thead><tr><th>Cours</th><th>Inscrits</th><th>Remis</th><th>Moyenne</th></tr></thead><tbody>{rows.map(row => <tr key={row.title}><td>{row.title}</td><td>{row.total}</td><td>{row.submitted}</td><td>{row.average}</td></tr>)}</tbody></table></div></section>
  </>;
}
