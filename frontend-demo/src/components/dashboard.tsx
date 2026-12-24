"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, GraduationCap, Plus, Users, UsersRound, Clock3, LibraryBig } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { classNames, courseName, formatDate, fullName, personName, visibleSessions } from "@/lib/demo-repository";
import { rolePaths } from "@/lib/types";
import { Badge, PageHeader, Progress } from "./ui";

function HeroArt() {
  return <svg className="hero-art" viewBox="0 0 440 210" fill="none" aria-hidden="true">
    <defs><pattern id="hero-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" stroke="#9DB7D1" strokeOpacity=".16" /></pattern></defs>
    <rect width="440" height="210" fill="url(#hero-grid)" />
    <g stroke="#D6B77D" strokeWidth="1.2" opacity=".65">
      <path d="M76 210V122L220 41l144 81v88M99 210v-78l121-68 121 68v78M123 210v-65l97-55 97 55v65M148 210v-51l72-41 72 41v51" />
      <path d="M220 41v169M76 122l144 82 144-82M99 132l121 69 121-69M123 145l97 55 97-55" opacity=".55" />
      <path d="M40 188C122 169 153 46 251 24S392 39 440 5M31 204C129 184 173 63 257 40S391 55 440 23" strokeOpacity=".35" />
    </g>
  </svg>;
}
export function Dashboard() {
  const { data, role, personId } = useDemo();
  const person = data.people.find(p => p.id === personId);
  if (!person) return <div className="loading-skeleton" role="status" aria-label="Préparation de l’espace" />;
  const sessions = visibleSessions(data, role, personId);
  const sessionIds = new Set(sessions.map(s => s.id));
  const enrollments = data.enrollments.filter(e => sessionIds.has(e.sessionId) && (role !== "STUDENT" || e.studentId === personId));
  const submitted = enrollments.filter(e => e.status === "Soumis").length;
  const teacherCourses = data.courses.filter(c => c.teacherId === personId);
  const activeSessions = sessions.filter(s => s.status === "Ouverte");
  const notices = data.notices.filter(n => n.personId === personId).slice(0, 3);
  const cards = role === "ADMIN" ? [
    { label: "Cours publiés", value: data.courses.filter(c => c.status === "Publié").length, icon: BookOpen, href: "/admin/cours", tone: "blue" },
    { label: "Étudiants inscrits", value: data.people.filter(p => p.role === "STUDENT" && p.active).length, icon: Users, href: "/admin/etudiants", tone: "gold" },
    { label: "Enseignants actifs", value: data.people.filter(p => p.role === "TEACHER" && p.active).length, icon: UsersRound, href: "/admin/enseignants", tone: "teal" },
    { label: "Sessions ouvertes", value: activeSessions.length, icon: CalendarDays, href: "/admin/sessions", tone: "violet" },
  ] : role === "TEACHER" ? [
    { label: "Cours attribués", value: teacherCourses.length, icon: BookOpen, href: "/enseignant/mes-cours", tone: "blue" },
    { label: "Travaux remis", value: enrollments.filter(e => e.status === "Soumis").length, icon: ClipboardList, href: "/enseignant/mes-sessions", tone: "gold" },
    { label: "Étudiants suivis", value: new Set(enrollments.map(e => e.studentId)).size, icon: Users, href: "/enseignant/etudiants", tone: "teal" },
    { label: "Sessions ouvertes", value: activeSessions.length, icon: CalendarDays, href: "/enseignant/mes-sessions", tone: "violet" },
  ] : [
    { label: "Mes cours", value: sessions.length, icon: BookOpen, href: "/etudiant/mes-cours", tone: "blue" },
    { label: "À commencer", value: enrollments.filter(e => e.status === "À commencer").length, icon: Clock3, href: "/etudiant/mes-cours", tone: "gold" },
    { label: "Résultats obtenus", value: submitted, icon: CheckCircle2, href: "/etudiant/resultats", tone: "teal" },
    { label: "Ma bibliothèque", value: sessions.filter(s => s.status !== "Annulée" && s.status !== "Archivée").length, icon: LibraryBig, href: "/etudiant/bibliotheque", tone: "violet" },
  ];
  const createPath = role === "ADMIN" ? "/admin/cours/nouveau" : role === "TEACHER" ? "/enseignant/mes-cours" : "/etudiant/mes-cours";
  const chartClasses = data.classes.filter(c => enrollments.some(e => data.people.find(p => p.id === e.studentId)?.classId === c.id));
  const chart = chartClasses.map(c => {
    const rows = enrollments.filter(e => data.people.find(p => p.id === e.studentId)?.classId === c.id);
    const done = rows.filter(e => e.status === "Soumis").length;
    const running = rows.filter(e => e.status === "Lecture en cours" || e.status === "Évaluation en cours").length;
    return { name: c.name, label: c.program ? `${c.program} · ${c.level}` : c.name, done, running, waiting: rows.length - done - running, total: rows.length };
  });
  const max = Math.max(1, ...chart.map(c => c.total));
  return <>
    <PageHeader eyebrow={role === "ADMIN" ? "Pilotage institutionnel" : role === "TEACHER" ? "Espace pédagogique" : "Espace apprentissage"}
      title={role === "STUDENT" ? "Mon accueil" : "Tableau de bord"} description={role === "ADMIN" ? "Suivez l’activité pédagogique de votre établissement." : role === "TEACHER" ? "Retrouvez vos cours et l’activité de vos classes." : "Retrouvez vos cours et suivez votre progression."} />
    <section className="welcome-banner">
      <HeroArt /><div className="welcome-content"><div className="hero-kicker"><span /> Année académique 2026–2027</div>
        <h2>Bienvenue, {person.first}</h2>
        <p>{role === "ADMIN" ? "Votre espace de pilotage pédagogique est prêt." : role === "TEACHER" ? "Votre espace pédagogique vous attend." : "Poursuivez votre parcours d’apprentissage."}</p>
      </div><Link href={createPath} className="hero-action">{role === "ADMIN" ? <Plus size={17} /> : <ArrowRight size={17} />}{role === "ADMIN" ? "Nouveau cours" : role === "TEACHER" ? "Voir mes cours" : "Voir mes cours"}</Link>
    </section>
    <section className="stat-grid" aria-label="Indicateurs clés">{cards.map(({ label, value, icon: Icon, href, tone }) => <Link href={href} className="stat-card" key={label}>
      <span className={`stat-icon ${tone}`}><Icon size={21} strokeWidth={1.8} /></span><span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span><ArrowRight className="stat-arrow" size={16} />
    </Link>)}</section>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><div className="section-kicker">Participation</div><h2>{role === "STUDENT" ? "Mon parcours" : "Activité par classe"}</h2></div><span className="subtle-tag">Toutes les sessions</span></div>
        {role === "STUDENT" ? <div className="student-progress">{sessions.map(s => {
          const e = enrollments.find(e => e.sessionId === s.id);
          return <Progress key={s.id} label={courseName(data, s.courseId)} value={e?.status === "Soumis" ? 100 : (e?.section ?? 0) * 50} />;
        })}</div> : <><div className="chart-area" aria-label="Répartition des inscriptions par classe">
          <div className="chart-grid-lines"><span /><span /><span /><span /></div>
          {chart.map(c => <div className="chart-column" key={c.name}><div className="bar-stack" style={{ height: `${Math.max(5, c.total / max * 100)}%` }}>
            <span className="bar-wait" style={{ flex: c.waiting }} /><span className="bar-running" style={{ flex: c.running }} /><span className="bar-done" style={{ flex: c.done }} />
          </div><small title={c.name}>{c.label}</small></div>)}
        </div><div className="chart-legend"><span><i className="legend-done" />Soumis</span><span><i className="legend-running" />En cours</span><span><i className="legend-wait" />À commencer</span></div></>}
      </section>
      <section className="panel activity-panel"><div className="panel-heading"><div><div className="section-kicker">Journal</div><h2>Activité récente</h2></div>
        <Link className="text-link" href={`${rolePaths[role]}/notifications`}>Tout voir <ArrowRight size={15} /></Link></div>
        <div className="activity-list">{notices.length ? notices.map(n => <Link href={n.href} className="activity-item" key={n.id}>
          <span className="activity-icon"><ClipboardList size={17} /></span><span><strong>{n.title}</strong><small>{n.body}</small><time>{formatDate(n.date)}</time></span>
        </Link>) : <p className="muted">Aucune activité récente.</p>}</div>
      </section>
    </div>
    <section className="panel recent-panel"><div className="panel-heading"><div><div className="section-kicker">Suivi</div><h2>{role === "TEACHER" ? "Cours attribués" : "Sessions récentes"}</h2></div>
      <Link className="text-link" href={role === "ADMIN" ? "/admin/sessions" : role === "TEACHER" ? "/enseignant/mes-cours" : "/etudiant/mes-cours"}>{role === "TEACHER" ? "Voir mes cours" : "Voir les sessions"} <ArrowRight size={15} /></Link></div>
      {role === "TEACHER" ? <div className="stack">{teacherCourses.length ? teacherCourses.map(c =>
        <div className="resource-row" key={c.id}><span><strong>{c.title}</strong><small>{c.level}</small></span>
          <Link className="btn btn-outline" href={"/enseignant/mes-cours/" + c.id}>Cours et suivi <ArrowRight size={15} /></Link></div>
      ) : <p className="muted">Aucun cours attribué pour le moment.</p>}</div> : <>
      <div className="table-scroll"><table><thead><tr><th>Cours</th>{role !== "STUDENT" && <th>Classe</th>}<th>Responsable</th><th>Statut</th><th /></tr></thead>
        <tbody>{sessions.slice(0, 4).map(s => <tr key={s.id}><td><strong>{courseName(data, s.courseId)}</strong></td>{role !== "STUDENT" && <td>{classNames(data, s.classIds)}</td>}<td>{personName(data, s.teacherId)}</td><td><Badge>{s.status}</Badge></td>
          <td><Link className="row-link" aria-label={`Ouvrir ${courseName(data, s.courseId)}`} href={role === "ADMIN" ? `/admin/sessions/${s.id}` : `/etudiant/session/${s.id}`}><ArrowRight size={17} /></Link></td></tr>)}</tbody></table></div></>}
    </section>
    {role === "ADMIN" && <div className="quick-actions"><span><GraduationCap size={17} /> Actions rapides</span>
      <Link href="/admin/cours/nouveau">Créer un cours</Link><Link href="/admin/etudiants?nouveau=1">Ajouter un étudiant</Link><Link href="/admin/enseignants?nouveau=1">Ajouter un enseignant</Link>
      <span className="sr-only">Administratrice {fullName(person)}</span></div>}
  </>;
}
