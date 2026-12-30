"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CalendarClock, CalendarDays, CheckCircle2, ClipboardCheck, ClipboardList, GraduationCap, Plus, Users, UsersRound, LibraryBig, FileText, Bell, CircleHelp } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { classNames, courseName, formatDate, fullName, personName, visibleSessions } from "@/lib/demo-repository";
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
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const person = data.people.find(p => p.id === personId);
  if (!person) return <div className="loading-skeleton" role="status" aria-label="Préparation de l’espace" />;

  const sessions = visibleSessions(data, role, personId);
  const sessionIds = new Set(sessions.map(s => s.id));
  const enrollments = data.enrollments.filter(e => sessionIds.has(e.sessionId) && (role !== "STUDENT" || e.studentId === personId));
  const teacherCourses = data.courses.filter(c => c.teacherId === personId);
  const notices = data.notices.filter(n => n.personId === personId).slice(0, 3);
  const submitted = enrollments.filter(e => e.status === "Soumis").length;
  const activeSessions = sessions.filter(s => s.status === "Ouverte");

  if (role === "ADMIN") {
    const publishedCourses = data.courses.filter(course => course.status === "Publié").length;
    const students = data.people.filter(person => person.role === "STUDENT");
    const activeStudents = students.filter(student => student.active).length;
    const activeTeachers = data.people.filter(person => person.role === "TEACHER" && person.active).length;
    const finishedEnrollments = data.enrollments.filter(enrollment => enrollment.status === "Soumis" || enrollment.status === "Lecture terminée").length;
    const inProgressEnrollments = data.enrollments.filter(enrollment => enrollment.status === "Lecture en cours" || enrollment.status === "Évaluation en cours").length;
    const waitingEnrollments = data.enrollments.filter(enrollment => enrollment.status === "À commencer").length;
    const upcomingSessions = now === null ? 0 : data.sessions.filter(session => ["Ouverte", "Planifiée"].includes(session.status) && new Date(session.opens).getTime() > now).length;
    const draftSessions = data.sessions.filter(session => session.status === "Brouillon").length;
    const unreadNotices = data.notices.filter(notice => notice.personId === personId && !notice.read).length;
    const essaysToReview = data.enrollments.filter(enrollment => {
      if (enrollment.status !== "Soumis" || enrollment.score !== undefined) return false;
      const session = data.sessions.find(item => item.id === enrollment.sessionId);
      return data.courses.find(course => course.id === session?.courseId)?.exercise?.type === "EXPOSE";
    }).length;
    const completion = data.enrollments.length ? Math.round(finishedEnrollments / data.enrollments.length * 100) : 0;
    const academicYear = data.classes.find(item => item.year)?.year ?? "Année académique";
    const metrics = [
      { label: "Cours publiés", value: publishedCourses, caption: `${data.courses.length} au catalogue`, icon: BookOpen, href: "/admin/cours", tone: "blue" },
      { label: "Étudiants actifs", value: activeStudents, caption: `${students.length} inscrits`, icon: Users, href: "/admin/etudiants", tone: "gold" },
      { label: "Enseignants", value: activeTeachers, caption: "profils actifs", icon: UsersRound, href: "/admin/enseignants", tone: "teal" },
      { label: "Sessions ouvertes", value: activeSessions.length, caption: `${sessions.length} au total`, icon: CalendarDays, href: "/admin/sessions", tone: "violet" },
    ];
    return <>
      <section className="welcome-banner admin-hero">
        <HeroArt /><div className="welcome-content"><div className="hero-kicker"><span /> PILOTAGE INSTITUTIONNEL <i>{academicYear}</i></div><h2>Bonjour, {person.first}.</h2><p>Votre établissement, son activité et les priorités pédagogiques en un regard.</p>
          <div className="admin-hero-signals"><span><i className="signal-live" /> {activeSessions.length} session{activeSessions.length === 1 ? "" : "s"} ouverte{activeSessions.length === 1 ? "" : "s"}</span><span>{activeStudents} étudiant{activeStudents === 1 ? "" : "s"} actif{activeStudents === 1 ? "" : "s"}</span></div>
        </div>
        <Link href="/admin/cours/nouveau" className="hero-action"><Plus size={17} /> Créer un cours <ArrowRight size={15} /></Link>
      </section>
      <section className="admin-section-heading"><div><div className="section-kicker">En un regard</div><h2>Repères de l’établissement</h2></div><span>Données institutionnelles actualisées</span></section>
      <section className="stat-grid admin-metrics" aria-label="Indicateurs de l’établissement">{metrics.map(({ label, value, caption, icon: Icon, href, tone }) => <Link href={href} className={`stat-card admin-metric-card ${tone}`} key={label}>
        <span className={`stat-icon ${tone}`}><Icon size={21} strokeWidth={1.8} /></span><span className="stat-value">{value}</span><span className="stat-label">{label}</span><small className="admin-metric-caption">{caption}</small><ArrowRight className="stat-arrow" size={16} />
      </Link>)}</section>
      <section className="admin-priorities" aria-labelledby="admin-priorities-title">
        <div className="admin-priorities-heading"><div><div className="section-kicker">À traiter</div><h2 id="admin-priorities-title">Priorités de l’établissement</h2></div><span>Les actions urgentes en un coup d’œil</span></div>
        <div className="admin-priority-grid">
          <Link className="admin-priority-card" href="/admin/resultats"><span className="admin-priority-icon review"><ClipboardCheck size={18} /></span><span><strong>{essaysToReview}</strong><small>Travaux à corriger</small></span><ArrowRight size={16} /></Link>
          <Link className="admin-priority-card" href="/admin/sessions"><span className="admin-priority-icon upcoming"><CalendarClock size={18} /></span><span><strong>{upcomingSessions}</strong><small>Sessions à venir</small></span><ArrowRight size={16} /></Link>
          <Link className="admin-priority-card" href="/admin/notifications"><span className="admin-priority-icon notices"><Bell size={18} /></span><span><strong>{unreadNotices}</strong><small>Notifications non lues</small></span><ArrowRight size={16} /></Link>
          <Link className="admin-priority-card" href="/admin/sessions"><span className="admin-priority-icon drafts"><CalendarDays size={18} /></span><span><strong>{draftSessions}</strong><small>Sessions à publier</small></span><ArrowRight size={16} /></Link>
        </div>
      </section>
      <div className="admin-dashboard-grid admin-insight-grid">
        <section className="panel admin-overview-panel"><div className="panel-heading"><div><div className="section-kicker">Parcours étudiants</div><h2>Avancement pédagogique</h2></div><Link className="text-link" href="/admin/resultats">Voir les résultats <ArrowRight size={15} /></Link></div>
          {data.enrollments.length ? <div className="admin-overview-content"><div className="admin-completion-ring" role="img" aria-label={`${completion} % des inscriptions sont terminées`} style={{ background: `conic-gradient(var(--action) ${completion}%, var(--line) 0)` }}><div><strong>{completion}%</strong><span>terminés</span></div></div>
            <div className="admin-overview-stats"><div><span className="admin-status-dot finished" /><span><strong>{finishedEnrollments}</strong><small>Parcours terminés</small></span></div><div><span className="admin-status-dot underway" /><span><strong>{inProgressEnrollments}</strong><small>En cours</small></span></div><div><span className="admin-status-dot waiting" /><span><strong>{waitingEnrollments}</strong><small>À commencer</small></span></div></div>
            <div className="admin-overview-foot"><span>{data.enrollments.length} inscription{data.enrollments.length === 1 ? "" : "s"} suivie{data.enrollments.length === 1 ? "" : "s"}</span><span>{finishedEnrollments} terminée{finishedEnrollments === 1 ? "" : "s"}</span></div>
          </div> : <div className="admin-overview-empty"><span className="admin-empty-mark"><GraduationCap size={23} /></span><div><strong>Le suivi pédagogique se met en place</strong><p>Les inscriptions et la progression apparaîtront ici après la publication d’un cours.</p></div><Link className="btn btn-outline" href="/admin/cours/nouveau">Publier un cours <ArrowRight size={15} /></Link></div>}
        </section>
        <section className="panel activity-panel admin-activity-panel"><div className="panel-heading"><div><div className="section-kicker">Informations</div><h2>Activité récente</h2></div><Link className="text-link" href="/admin/notifications">Tout voir <ArrowRight size={15} /></Link></div>
          <div className="activity-list">{notices.length ? notices.map(n => <Link href={n.href} className="activity-item" key={n.id}><span className="activity-icon"><Bell size={17} /></span><span><strong>{n.title}</strong><small>{n.body}</small><time>{formatDate(n.date)}</time></span></Link>) : <p className="muted">Aucune activité récente.</p>}</div>
        </section>
      </div>
      <section className="panel recent-panel admin-sessions-panel"><div className="panel-heading"><div><div className="section-kicker">Calendrier pédagogique</div><h2>Sessions récentes</h2></div><Link className="text-link" href="/admin/sessions">Toutes les sessions <ArrowRight size={15} /></Link></div>
        {sessions.length ? <div className="admin-session-list">{sessions.slice(0, 5).map(session => {
          const course = data.courses.find(item => item.id === session.courseId);
          const participants = data.enrollments.filter(enrollment => enrollment.sessionId === session.id);
          const finished = participants.filter(enrollment => enrollment.status === "Soumis" || enrollment.status === "Lecture terminée").length;
          const percent = participants.length ? Math.round(finished / participants.length * 100) : 0;
          return <Link className="admin-session-card" href={`/admin/sessions/${session.id}`} key={session.id}>
            <span className="admin-session-icon"><BookOpen size={19} /></span><span className="admin-session-main"><strong>{courseName(data, session.courseId)}</strong><small>{course?.program ?? course?.subject ?? "Cours institutionnel"} · {classNames(data, session.classIds)}</small><small className="admin-session-teacher">Responsable · {personName(data, session.teacherId)}</small></span>
            <span className="admin-session-progress"><span><i style={{ width: `${percent}%` }} /></span><small>{participants.length ? `${finished}/${participants.length} terminés` : "En attente d’inscriptions"}</small></span><Badge>{session.status}</Badge><ArrowRight className="admin-session-arrow" size={17} />
          </Link>;
        })}</div> : <div className="admin-empty"><CalendarDays size={21} /><strong>Aucune session récente</strong><span>Les sessions apparaîtront ici après publication de cours.</span><Link className="btn btn-outline" href="/admin/cours/nouveau">Créer un cours <ArrowRight size={15} /></Link></div>}
      </section>
    </>;
  }

  if (role === "TEACHER") {
    const waiting = enrollments.filter(e => {
      if (e.status !== "Soumis" || !e.submission || e.submission.grade !== undefined) return false;
      const session = sessions.find(item => item.id === e.sessionId);
      return data.courses.find(course => course.id === session?.courseId)?.exercise?.type === "EXPOSE";
    }).length;
    return <>
      <PageHeader eyebrow="Espace pédagogique" title="Mon activité d’enseignement" description="Vos cours, vos classes et le suivi des travaux au même endroit." />
      <section className="teacher-hero"><div className="teacher-hero-copy"><div className="hero-kicker"><span /> VOTRE ESPACE DE TRAVAIL</div><h2>Bonjour, {person.first}</h2><p>Retrouvez rapidement vos cours attribués et les travaux à examiner.</p><Link href="/enseignant/mes-cours" className="btn btn-primary">Ouvrir mes cours <ArrowRight size={16} /></Link></div>
        <div className="teacher-hero-stat"><span className="teacher-hero-stat-icon"><ClipboardList size={20} /></span><strong>{waiting}</strong><span>{waiting === 1 ? "travail à corriger" : "travaux à corriger"}</span><Link href="/enseignant/corrections">Ouvrir la file de correction <ArrowRight size={14} /></Link></div>
      </section>
      <section className="teacher-stat-row" aria-label="Mon activité"><Link href="/enseignant/mes-cours"><BookOpen size={19} /><span><strong>{teacherCourses.length}</strong><small>Cours attribués</small></span><ArrowRight size={16} /></Link><Link href="/enseignant/corrections"><ClipboardCheck size={19} /><span><strong>{waiting}</strong><small>Travaux à corriger</small></span><ArrowRight size={16} /></Link><Link href="/enseignant/mes-sessions"><CalendarDays size={19} /><span><strong>{activeSessions.length}</strong><small>Sessions ouvertes</small></span><ArrowRight size={16} /></Link><Link href="/enseignant/etudiants"><Users size={19} /><span><strong>{new Set(enrollments.map(e => e.studentId)).size}</strong><small>Étudiants suivis</small></span><ArrowRight size={16} /></Link></section>
      <div className="teacher-dashboard-grid"><section className="panel teacher-courses-panel"><div className="panel-heading"><div><div className="section-kicker">Enseignement</div><h2>Mes cours</h2></div><Link className="text-link" href="/enseignant/mes-cours">Tout afficher <ArrowRight size={15} /></Link></div>
        <div className="teacher-course-list">{teacherCourses.length ? teacherCourses.slice(0, 5).map(course => <Link className="teacher-course-item" href={`/enseignant/mes-cours/${course.id}`} key={course.id}><span className="teacher-course-icon"><BookOpen size={18} /></span><span className="teacher-course-copy"><strong>{course.title}</strong><small>{course.program ?? course.subject} · {course.level}</small></span><span className="teacher-course-meta">{data.sessions.filter(s => s.courseId === course.id).length} session(s)</span><ArrowRight size={16} /></Link>) : <div className="role-empty"><BookOpen size={23} /><strong>Aucun cours attribué</strong><span>Les cours qui vous sont confiés apparaîtront ici.</span></div>}</div>
      </section>
        <section className="panel teacher-notices-panel"><div className="panel-heading"><div><div className="section-kicker">À suivre</div><h2>Notifications</h2></div><Link className="text-link" href="/enseignant/notifications">Voir tout <ArrowRight size={15} /></Link></div><div className="activity-list">{notices.length ? notices.map(n => <Link href={n.href} className="activity-item" key={n.id}><span className="activity-icon"><Bell size={17} /></span><span><strong>{n.title}</strong><small>{n.body}</small><time>{formatDate(n.date)}</time></span></Link>) : <p className="muted">Aucune notification récente.</p>}</div></section>
      </div>
      <section className="teacher-followup-strip"><span className="followup-icon"><CircleHelp size={20} /></span><span><strong>Besoin de retrouver une classe ou un résultat ?</strong><small>Consultez le suivi des étudiants de vos cours.</small></span><Link className="btn btn-outline" href="/enseignant/etudiants">Ouvrir le suivi <ArrowRight size={15} /></Link></section>
    </>;
  }

  const completed = enrollments.filter(e => e.status === "Soumis" || e.status === "Lecture terminée").length;
  const progress = sessions.length ? Math.round(completed / sessions.length * 100) : 0;
  return <>
    <PageHeader eyebrow="Mon apprentissage" title="Mon espace étudiant" description="Reprenez vos cours et suivez votre progression académique." />
    <section className="student-hero"><div className="student-hero-copy"><div className="hero-kicker"><span /> ESPACE ÉTUDIANT</div><h2>Bonjour, {person.first}</h2><p>Un cours à continuer ? Votre parcours reprend là où vous l’avez laissé.</p><Link href="/etudiant/mes-cours" className="btn btn-primary">Continuer mes cours <ArrowRight size={16} /></Link></div>
      <div className="student-progress-orb" style={{ background: `conic-gradient(#f0bd55 ${progress}%, #ffffff1c ${progress}% 100%)` }} role="img" aria-label={`Progression ${progress} pour cent`}><div><strong>{progress}<small>%</small></strong><span>progression<br />globale</span></div></div>
      <div className="student-hero-foot"><span><BookOpen size={16} /> {sessions.length} cours accessibles</span><span><CheckCircle2 size={16} /> {completed} terminé{completed === 1 ? "" : "s"}</span></div>
    </section>
    <section className="student-learning-section"><div className="student-section-heading"><div><div className="section-kicker">Votre espace de travail</div><h2>Reprendre l’apprentissage</h2><p>Accédez aux supports, consignes et évaluations associés à vos cours.</p></div><Link className="text-link" href="/etudiant/bibliotheque">Ma bibliothèque <ArrowRight size={15} /></Link></div>
      {sessions.length ? <div className="student-course-grid">{sessions.slice(0, 6).map(session => {
        const enrollment = enrollments.find(e => e.sessionId === session.id);
        const course = data.courses.find(c => c.id === session.courseId);
        const done = enrollment?.status === "Soumis" || enrollment?.status === "Lecture terminée" && !course?.exercise;
        const value = done ? 100 : enrollment?.status === "Évaluation en cours" ? 72 : enrollment?.status === "Lecture en cours" ? 38 : enrollment?.status === "Lecture terminée" ? 60 : 0;
        const exerciseAction = enrollment?.status === "Lecture terminée" && course?.exercise
          ? course.exercise.type === "QCM" ? "Répondre au QCM" : "Remettre le travail"
          : enrollment?.status === "Évaluation en cours" && course?.exercise
            ? course.exercise.type === "QCM" ? "Reprendre le QCM" : "Reprendre la remise"
            : enrollment?.status === "Soumis" ? "Voir le résultat" : done ? "Revoir le cours" : value ? "Continuer" : "Commencer";
        return <article className="student-course-card" key={session.id}><div className="student-course-card-top"><span className="student-course-icon"><BookOpen size={19} /></span><Badge>{enrollment?.status ?? session.status}</Badge></div><div className="student-course-card-copy"><small>{course?.program ?? course?.subject ?? "Cours"} · {course?.level ?? ""}</small><h3>{courseName(data, session.courseId)}</h3><p>Enseignant : {personName(data, session.teacherId)}</p></div>{course?.exercise && <div className="student-exercise-summary"><span><ClipboardList size={17} /></span><div><strong>{course.exercise.type === "QCM" ? "QCM à répondre" : course.exercise.title}</strong><small>{enrollment?.status === "Lecture terminée" ? "Prêt à commencer" : enrollment?.status === "Évaluation en cours" ? "Votre exercice est en cours" : enrollment?.status === "Soumis" ? "Exercice envoyé" : "Accessible après consultation du support"}</small></div></div>}<Progress value={value} label="Progression" /><Link className="student-course-cta" href={`/etudiant/session/${session.id}`}>{exerciseAction} <ArrowRight size={15} /></Link></article>;
      })}</div> : <div className="role-empty student-empty"><LibraryBig size={27} /><strong>Votre bibliothèque se prépare</strong><span>Les cours attribués à votre classe apparaîtront ici.</span><Link className="btn btn-outline" href="/etudiant/bibliotheque">Ouvrir ma bibliothèque <ArrowRight size={15} /></Link></div>}
    </section>
    <div className="student-bottom-grid"><Link className="student-shortcut" href="/etudiant/resultats"><span className="shortcut-icon"><CheckCircle2 size={19} /></span><span><strong>Mes résultats</strong><small>{submitted} résultat{submitted === 1 ? "" : "s"} disponible{submitted === 1 ? "" : "s"}</small></span><ArrowRight size={16} /></Link><Link className="student-shortcut" href="/etudiant/notifications"><span className="shortcut-icon shortcut-gold"><Bell size={19} /></span><span><strong>Notifications</strong><small>Consulter les annonces de vos cours</small></span><ArrowRight size={16} /></Link><Link className="student-shortcut" href="/etudiant/bibliotheque"><span className="shortcut-icon shortcut-violet"><FileText size={19} /></span><span><strong>Ma bibliothèque</strong><small>Supports et ressources pédagogiques</small></span><ArrowRight size={16} /></Link></div>
  </>;
}
