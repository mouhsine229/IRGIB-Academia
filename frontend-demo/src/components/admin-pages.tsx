"use client";

import Link from "next/link";
import { useState } from "react";
import { Archive, Pencil, Plus, Upload } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { classNames, courseName, formatDate, personName, uid, visibleSessions } from "@/lib/demo-repository";
import type { Course, Person } from "@/lib/types";
import { CourseEditor } from "./course-editor";
import { CreateEntityButton, DemoForm, LinkShare } from "./demo-forms";
import { DocumentViewer } from "./document-viewer";
import { PhotoEditor, TeacherAvatar } from "./teacher-profile";
import { SubmittedFiles, submissionStatus, WorkDetails } from "./submissions";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Badge, Confirm, DataTable, EmptyState, Field, Modal, PageHeader, Progress } from "./ui";
import { AgendaPage, ReportsPage } from "./insight-pages";
import { CourseDiscussions } from "./course-discussions";

type Row = { id: string; [key: string]: string };
const columns = (labels: Record<string, string>) => Object.entries(labels).map(([key, label]) => ({
  label, value: (r: Row) => r[key] ?? "", render: key === "Statut" ? (r: Row) => <Badge>{r[key]}</Badge> : undefined,
}));
function RowLink({ href }: { href: string }) { return <Link className="text-link" href={href}>Consulter</Link>; }
function CourseRedirect({ href = "/admin/cours" }: { href?: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); }, [router, href]);
  return <p role="status">Redirection vers les cours…</p>;
}

export function AdminPages({ parts }: { parts: string[] }) {
  const { data, mutate } = useDemo();
  const [confirm, setConfirm] = useState<{ title: string; action: () => void } | null>(null);
  const [editing, setEditing] = useState<Person | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState<Course | null>(null);
  const [area, id, sub] = parts;
  if (area === "agenda") return <AgendaPage role="ADMIN" />;
  if (area === "rapports") return <ReportsPage role="ADMIN" />;
  if (area === "discussions") return <CourseDiscussions />;
  if (area === "cours" && id === "nouveau") return <CourseEditor />;
  if (area === "cours" && id && sub === "modifier") return <CourseEditor id={id} />;
  if (area === "affectations" || (area === "sessions" && id === "nouvelle")) return <CourseRedirect />;
  if (area === "sessions" && id && sub === "modifier") {
    const session = data.sessions.find(s => s.id === id);
    return <CourseRedirect href={session ? "/admin/cours/" + session.courseId + "/modifier" : "/admin/cours"} />;
  }
  const dialogs = <>
    {confirm && <Confirm title={confirm.title} description="Cette action mettra à jour l’enregistrement sélectionné." onClose={() => setConfirm(null)} onConfirm={confirm.action} />}
    {editing && <DemoForm title="Modifier la personne" initial={{ first: editing.first, last: editing.last, code: editing.code, subject: editing.subject ?? "", classId: editing.classId ?? "" }}
      fields={[{ key: "first", label: "Prénom", required: true }, { key: "last", label: "Nom", required: true }, { key: "code", label: "Identifiant", required: true },
        ...(editing.role === "STUDENT" ? [{ key: "classId", label: "Classe", required: true, options: data.classes.map(c => ({ value: c.id, label: c.name })) }] : [{ key: "subject", label: "Matière", required: true }])]}
      onClose={() => setEditing(null)} onSave={v => mutate(d => { const p = d.people.find(p => p.id === editing.id)!; Object.assign(p, v); }, "Profil modifié.")} />}
    {importOpen && <ImportStudents onClose={() => setImportOpen(false)} />}
    {preview && <Modal title={preview.title} onClose={() => setPreview(null)}>{preview.sections.map(s => <article key={s.id}><h3>{s.title}</h3><p>{s.body}</p></article>)}</Modal>}
  </>;
  if (area === "cours" && id) {
    const c = data.courses.find(c => c.id === id);
    if (!c) return <Missing />;
    const sessions = data.sessions.filter(s => s.courseId === c.id);
    return <><PageHeader eyebrow="Catalogue pédagogique" title={c.title} description={`${c.subject} · ${c.level} · ${c.year}`}
      action={<><Link className="btn btn-primary" href={`/admin/cours/${id}/modifier`}><Pencil size={16} /> Modifier</Link>
        <button className="btn btn-outline" onClick={() => setConfirm({ title: "Archiver ce cours ?", action: () => mutate(d => { d.courses.find(x => x.id === id)!.status = "Archivé"; }, "Cours archivé.") })}><Archive size={16} /> Archiver</button></>} />
      <section className="panel content-panel"><div className="panel-heading"><h2>Présentation</h2><Badge>{c.status}</Badge></div><p>{c.description}</p>
        <div className="identity-line"><TeacherAvatar person={data.people.find(p => p.id === c.teacherId)} /><span>{personName(data, c.teacherId)}</span></div></section>
      <section className="panel content-panel"><h2>Contenu pédagogique</h2>{c.sections.map((s, i) => <div className="chapter-preview" key={s.id}><span className="section-kicker">Chapitre {i + 1}</span><h3>{s.title}</h3><p>{s.body}</p>{s.note && <div className="info-box">{s.note}</div>}</div>)}</section>
      <section className="panel content-panel"><h2>Documents et exercices</h2>{c.resources.map(r => <DocumentViewer resource={r} key={r.id} />)}
        <p>{c.exercise?.type === "EXPOSE" ? c.exercise.title : c.questions.filter(q => !q.sectionId).length + " question(s) finale(s)"}</p></section>
      <section className="panel content-panel"><h2>Suivi des étudiants</h2>{sessions.length ? sessions.map(s => <p key={s.id}><RowLink href={`/admin/sessions/${s.id}`} /> · {s.status}</p>) : <EmptyState title="Aucun suivi disponible" description="Ce cours ne possède pas encore de session publiée." />}</section>{dialogs}</>;
  }
  if (area === "cours") {
    const rows: Row[] = data.courses.map(c => ({ id: c.id, Cours: c.title, Matière: c.subject, Niveau: c.level, Enseignant: personName(data, c.teacherId), Statut: c.status, Modifié: formatDate(c.updated) }));
    return <><PageHeader eyebrow="Pédagogie" title="Catalogue des cours" description="Organisez les contenus pédagogiques de l’établissement." action={<Link className="btn btn-primary" href="/admin/cours/nouveau"><Plus size={17} /> Créer un cours</Link>} />
      <DataTable<Row> rows={rows} columns={columns({ Cours: "Cours", Matière: "Matière", Niveau: "Niveau", Enseignant: "Enseignant", Statut: "Statut", Modifié: "Modifié" }).map(c =>
        c.label === "Enseignant" ? { ...c, render: (r: Row) => <span className="identity-line"><TeacherAvatar person={data.people.find(p => p.id === data.courses.find(course => course.id === r.id)?.teacherId)} />{r.Enseignant}</span> } : c)}
        filters={["Matière", "Niveau", "Statut", "Enseignant"].map(k => ({ label: k, value: r => r[k] }))} actions={r => <RowLink href={`/admin/cours/${r.id}`} />} />{dialogs}</>;
  }
  if (area === "sessions") {
    if (id) return <SessionDetail id={id} admin />;
    const rows: Row[] = data.sessions.map(s => ({ id: s.id, Cours: courseName(data, s.courseId), Classe: classNames(data, s.classIds), Enseignant: personName(data, s.teacherId), Ouverture: formatDate(s.opens), Statut: s.status }));
    return <><PageHeader eyebrow="Pédagogie" title="Sessions" description="Consultez le suivi des cours publiés." />
      <DataTable<Row> rows={rows} columns={columns({ Cours: "Cours", Classe: "Classe", Enseignant: "Enseignant", Ouverture: "Ouverture", Statut: "Statut" })} filters={["Classe", "Enseignant", "Statut"].map(k => ({ label: k, value: r => r[k] }))} actions={r => <RowLink href={`/admin/sessions/${r.id}`} />} /></>;
  }
  if (area === "classes") {
    if (id) {
      const c = data.classes.find(c => c.id === id); if (!c) return <Missing />;
      const rows: Row[] = data.people.filter(p => p.classId === id).map(p => ({ id: p.id, Matricule: p.code, Nom: `${p.first} ${p.last}`, Statut: p.active ? "Actif" : "Désactivé" }));
      return <><PageHeader eyebrow="Classes" title={c.name} description={`${c.level} · ${c.year}`} />
        <DataTable<Row> rows={rows} columns={columns({ Matricule: "Matricule", Nom: "Nom", Statut: "Statut" })} actions={r => <RowLink href={`/admin/personnes/${r.id}`} />} />
        <section className="panel content-panel"><h2>Sessions de la classe</h2>{data.sessions.filter(s => s.classIds.includes(id)).map(s => <p key={s.id}><Link href={`/admin/sessions/${s.id}`}>{courseName(data, s.courseId)}</Link> · {s.status}</p>)}</section>{dialogs}</>;
    }
    const rows: Row[] = data.classes.map(c => ({ id: c.id, Classe: c.name, Niveau: c.level, Année: c.year, Effectif: String(data.people.filter(p => p.classId === c.id).length) }));
    return <><PageHeader eyebrow="Gestion" title="Classes" description="Consultez les formations et leurs effectifs." />
      <DataTable<Row> rows={rows} columns={columns({ Classe: "Classe", Niveau: "Niveau", Année: "Année", Effectif: "Effectif" })} filters={[{ label: "Niveau", value: r => r.Niveau }]} actions={r => <RowLink href={`/admin/classes/${r.id}`} />} /></>;
  }
  if (area === "personnes" && id) {
    const p = data.people.find(p => p.id === id); if (!p) return <Missing />;
    return <><PageHeader eyebrow="Gestion des comptes" title={`${p.first} ${p.last}`} description={p.code} />
      <section className="panel content-panel"><div className="panel-heading"><h2>Fiche de la personne</h2><Badge>{p.active ? "Actif" : "Désactivé"}</Badge></div>
        {p.role === "TEACHER" && <div className="identity-line"><TeacherAvatar person={p} size={80} /><span>{p.photo ? "Photo de profil" : "Photo à ajouter"}</span></div>}
        <p>{p.role === "STUDENT" ? classNames(data, [p.classId ?? ""]) : p.subject}</p>
        <div className="form-actions">{p.role !== "TEACHER" && <button className="btn btn-primary" onClick={() => setEditing(p)}><Pencil size={16} /> Modifier</button>}
          <button className="btn btn-outline" onClick={() => setConfirm({ title: p.active ? "Désactiver ce compte ?" : "Réactiver ce compte ?", action: () => mutate(d => { d.people.find(x => x.id === id)!.active = !p.active; }, "État du compte modifié.") })}>{p.active ? "Désactiver" : "Réactiver"}</button>
        </div>
      </section>{dialogs}</>;
  }
  if (area === "etudiants" || area === "enseignants") {
    const student = area === "etudiants";
    const rows: Row[] = data.people.filter(p => p.role === (student ? "STUDENT" : "TEACHER")).map(p => ({
      id: p.id, Identifiant: p.code, Nom: `${p.first} ${p.last}`, [student ? "Classe" : "Matière"]: student ? classNames(data, [p.classId ?? ""]) : p.subject ?? "—", Statut: p.active ? "Actif" : "Désactivé",
    }));
    const group = student ? "Classe" : "Matière";
    return <><PageHeader eyebrow="Gestion des comptes" title={student ? "Étudiants" : "Enseignants"} description="Consultez et gérez les profils."
      action={<>{student && <button className="btn btn-outline" onClick={() => setImportOpen(true)}><Upload size={16} /> Importer CSV</button>}<CreateEntityButton kind={student ? "student" : "teacher"} /></>} />
      <DataTable<Row> rows={rows} columns={columns({ Identifiant: "Identifiant", Nom: "Nom", [group]: group, Statut: "Statut" }).map(c => !student && c.label === "Nom" ? { ...c, render: (r: Row) => <span className="identity-line"><TeacherAvatar person={data.people.find(p => p.id === r.id)} />{r.Nom}</span> } : c)}
        filters={[group, "Statut"].map(k => ({ label: k, value: r => r[k] }))} actions={r => <RowLink href={`/admin/personnes/${r.id}`} />} />{dialogs}</>;
  }
  if (area === "resultats") return <Results />;
  if (area === "notifications") return <Notifications />;
  if (area === "profil") return <Preferences profile />;
  return <Missing />;
}

export function Missing() {
  return <EmptyState title="Page introuvable" description="L’élément demandé est introuvable." />;
}
export function SessionDetail({ id, admin = false, roster = false }: { id: string; admin?: boolean; roster?: boolean }) {
  const { data, role, personId, mutate } = useDemo();
  const [stateChange, setStateChange] = useState<"Ouverte" | "Clôturée" | "Annulée" | "Archivée" | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const session = visibleSessions(data, role, personId).find(s => s.id === id);
  if (!session) return <Missing />;
  const entries = data.enrollments.filter(e => e.sessionId === id);
  const course = data.courses.find(c => c.id === session.courseId);
  const expose = course?.exercise?.type === "EXPOSE";
  const submitted = entries.filter(e => e.status === "Soumis").length;
  const rows: Row[] = entries.map(e => {
    const p = data.people.find(p => p.id === e.studentId);
    return { id: e.id, Matricule: p?.code ?? "", Étudiant: personName(data, e.studentId), Formation: classNames(data, [p?.classId ?? ""]),
      Statut: submissionStatus(e, course), Note: e.score === undefined || expose ? "—" : `${e.score}/20`,
      Fichiers: String(e.submission?.files.length ?? 0), Remise: e.status === "Soumis" && e.submittedAt ? new Date(e.submittedAt).toLocaleString("fr-FR") : "—" };
  });
  const base = admin ? "/admin/sessions" : "/enseignant/sessions";
  return <>
    <PageHeader eyebrow={admin ? "Suivi institutionnel" : "Mes sessions"} title={courseName(data, session.courseId)} description={`${personName(data, session.teacherId)} · ${classNames(data, session.classIds)}`}
      action={admin && session.status === "Planifiée" ? <Link className="btn btn-outline" href={`/admin/sessions/${id}/modifier`}>Modifier</Link> : undefined} />
    <section className="panel content-panel">
      <div className="panel-heading"><h2>Informations de session</h2><Badge>{session.status}</Badge></div>
      <div className="detail-grid"><div><small>Ouverture</small><strong>{formatDate(session.opens)}</strong></div><div><small>Clôture</small><strong>{formatDate(session.closes)}</strong></div>
        <div><small>Durée</small><strong>{session.duration} minutes</strong></div><div><small>Inscrits</small><strong>{entries.length}</strong></div></div>
      <Progress value={entries.length ? submitted / entries.length * 100 : 0} label="Taux de remise" />
      {admin && <LinkShare token={session.token} />}
      <div className="form-actions">{!roster && !admin && <Link className="btn btn-primary" href={`${base}/${id}/etudiants`}>Voir les étudiants</Link>}
        {!admin && <Link className="btn btn-outline" href="/enseignant/resultats">Résultats</Link>}</div>
    </section>
    <section className="section-title"><h2>Liste des inscrits</h2></section>
    <DataTable<Row> rows={rows} columns={columns({ Matricule: "Matricule", Étudiant: "Étudiant", Formation: "Formation", Statut: "Statut", ...(expose ? { Remise: "Remise", Fichiers: "Fichiers" } : { Note: "Note" }) })}
      filters={[{ label: "Statut", value: r => r.Statut }]} filename="inscrits.csv"
      actions={r => expose && !entries.find(e => e.id === r.id)?.submission ? <span className="muted">Aucun fichier</span> :
        <button className="btn btn-outline" onClick={() => setSelected(r.id)}>{expose ? "Voir les fichiers" : "Voir le détail"}</button>} />
    {selected && entries.find(e => e.id === selected) && <Modal title={"Remise · " + personName(data, entries.find(e => e.id === selected)!.studentId)} onClose={() => setSelected(null)}>
      {expose ? <SubmittedFiles entry={entries.find(e => e.id === selected)!} /> : <WorkDetails entries={entries.filter(e => e.id === selected)} />}</Modal>}
    {admin && <div className="form-actions">{(session.status === "Planifiée" ? ["Ouverte", "Annulée"] : session.status === "Ouverte" ? ["Clôturée", "Annulée"] : ["Clôturée", "Annulée"].includes(session.status) ? ["Archivée"] : []).map(s =>
      <button key={s} className="btn btn-outline" onClick={() => setStateChange(s as typeof stateChange)}>{s === "Ouverte" ? "Ouvrir" : s === "Clôturée" ? "Clôturer" : s === "Annulée" ? "Annuler" : "Archiver"}</button>)}</div>}
    {stateChange && <Confirm title={`Passer la session à « ${stateChange} » ?`} description="L’état sera mis à jour." onClose={() => setStateChange(null)}
      onConfirm={() => mutate(d => { d.sessions.find(s => s.id === id)!.status = stateChange; }, "État de session modifié.")} />}
  </>;
}

export function Results() {
  const { data, role, personId } = useDemo();
  const sessionIds = new Set(visibleSessions(data, role, personId).map(s => s.id));
  const entries = data.enrollments.filter(e => sessionIds.has(e.sessionId) && (role !== "STUDENT" || e.studentId === personId));
  const isExposed = (e: typeof entries[number]) => {
    const session = data.sessions.find(s => s.id === e.sessionId);
    return data.courses.find(c => c.id === session?.courseId)?.exercise?.type === "EXPOSE";
  };
  const scored = entries.filter(e => e.score !== undefined && !isExposed(e));
  const average = scored.length ? scored.reduce((sum, e) => sum + (e.score ?? 0), 0) / scored.length : 0;
  const rows: Row[] = entries.map(e => {
    const s = data.sessions.find(s => s.id === e.sessionId)!;
    return { id: e.id, Cours: courseName(data, s.courseId), ...(role === "STUDENT" ? {} : { Étudiant: personName(data, e.studentId), Classe: classNames(data, s.classIds) }),
      Statut: submissionStatus(e, data.courses.find(c => c.id === s.courseId)), Note: e.score === undefined || isExposed(e) ? "—" : `${e.score}/20`, Date: e.submittedAt ? formatDate(e.submittedAt) : "—" };
  });
  const labels = { Cours: "Cours", ...(role === "STUDENT" ? {} : { Étudiant: "Étudiant", Classe: "Classe" }), Statut: "Statut", Note: "Note", Date: "Date" };
  const studentAction = (row: Row) => {
    const entry = entries.find(item => item.id === row.id);
    const session = data.sessions.find(item => item.id === entry?.sessionId);
    const course = data.courses.find(item => item.id === session?.courseId);
    if (!entry || !session || !course || ["Soumis", "Expiré"].includes(entry.status)) return <span className="muted">Aucune action</span>;
    const evaluation = entry.status === "Évaluation en cours";
    const label = evaluation ? "Reprendre l’exercice" : course.exercise?.type === "EXPOSE"
      ? entry.status === "Lecture en cours" ? "Continuer le cours" : "Accéder au travail à remettre"
      : entry.status === "À commencer" ? "Commencer le cours"
        : entry.status === "Lecture terminée" ? "Faire l’exercice" : "Continuer le cours";
    return <Link className="btn btn-outline" href={`/etudiant/session/${session.id}${evaluation ? "/evaluation" : ""}`}>{label}</Link>;
  };
  return <><PageHeader eyebrow="Suivi pédagogique" title={role === "STUDENT" ? "Mes résultats" : "Résultats"} description="Consultez les résultats disponibles dans votre espace." />
    <div className="summary-grid"><div className="summary-card"><small>Notes disponibles</small><strong>{scored.length}</strong></div>
      <div className="summary-card"><small>Moyenne</small><strong>{scored.length ? average.toFixed(1) : "—"} / 20</strong></div>
      <div className="summary-card"><small>Taux de remise</small><strong>{entries.length ? Math.round(entries.filter(e => e.status === "Soumis").length / entries.length * 100) : 0} %</strong></div></div>
    <DataTable<Row> rows={rows} columns={columns(labels)} filters={["Cours", "Statut"].map(k => ({ label: k, value: r => r[k] }))} filename="resultats.csv"
      actions={role === "STUDENT" ? studentAction : undefined} />
    {role === "STUDENT" && scored.length > 0 && <section className="panel content-panel">
      <div className="section-kicker">Progression personnelle</div><h2>Mes notes</h2>
      {scored.map(e => {
        const session = data.sessions.find(s => s.id === e.sessionId)!;
        const course = data.courses.find(c => c.id === session.courseId)!;
        return <article className="chapter-preview" key={e.id}><Progress value={(e.score ?? 0) * 5} label={`${course.title} · ${e.score}/20`} />
          {Object.keys(e.answers).length > 0 && <details><summary>Consulter la correction</summary>
            {course.questions.filter(q => !q.sectionId).map(q => <p key={q.id}><strong>{q.prompt}</strong><br />
              Votre réponse · {q.options[e.answers[q.id]] ?? "Non renseignée"}<br />Correction · {q.options[q.answer]} · {q.feedback}</p>)}
          </details>}
        </article>;
      })}
    </section>}
  </>;
}

export function Notifications() {
  const { data, personId, mutate } = useDemo();
  const [filter, setFilter] = useState("Toutes");
  const notices = data.notices.filter(n => n.personId === personId && (filter === "Toutes" || (filter === "Non lues" ? !n.read : n.category === filter)));
  return <><PageHeader eyebrow="Centre d’activité" title="Notifications" description="Retrouvez les mises à jour de votre espace."
    action={<button className="btn btn-outline" onClick={() => mutate(d => { d.notices.filter(n => n.personId === personId).forEach(n => { n.read = true; }); }, "Notifications marquées comme lues.")}>Tout marquer comme lu</button>} />
    <div className="tabs">{["Toutes", "Non lues", "Affectations", "Sessions", "Évaluations"].map(t => <button className={filter === t ? "selected" : ""} key={t} onClick={() => setFilter(t)}>{t}</button>)}</div>
    <section className="panel content-panel">{notices.length ? notices.map(n => <article className="notice-row" key={n.id}>
      <div><div className="section-kicker">{n.category} · {formatDate(n.date)}</div><h3>{n.title}</h3><p>{n.body}</p></div>
      <div className="form-actions">{!n.read && <button className="btn btn-outline" onClick={() => mutate(d => { d.notices.find(x => x.id === n.id)!.read = true; }, "Notification marquée comme lue.")}>Marquer comme lu</button>}
        <Link className="btn btn-ghost" href={n.href} onClick={() => mutate(d => { d.notices.find(x => x.id === n.id)!.read = true; })}>Ouvrir</Link></div>
    </article>) : <EmptyState title="Aucune notification" description="Les nouvelles activités apparaîtront ici." />}</section></>;
}

export function Preferences({ profile = false }: { profile?: boolean }) {
  const { data, personId, role, mutate } = useDemo();
  const person = data.people.find(p => p.id === personId)!;
  const [tab, setTab] = useState(profile ? "Profil" : "Établissement");
  const [values, setValues] = useState<Record<string, string>>({ ...data.preferences, first: person.first, last: person.last,
    density: data.preferences[`density-${personId}`] ?? "Confortable" });
  if (role === "STUDENT") return <><PageHeader eyebrow="Mon espace" title="Mon profil" description="Informations de votre inscription." />
    <section className="panel content-panel"><div className="detail-grid">
      <div><small>Nom complet</small><strong>{person.first} {person.last}</strong></div>
      <div><small>Matricule</small><strong>{person.code}</strong></div>
        <div><small>Formation</small><strong>{data.classes.find(c => c.id === person.classId)?.name ?? "—"}</strong></div>
      <div><small>État</small><Badge>{person.active ? "Actif" : "Désactivé"}</Badge></div>
    </div></section></>;
  if (role === "TEACHER") return <><PageHeader eyebrow="Mon espace" title="Mon profil" description="Vos informations personnelles sont en lecture seule." />
    <section className="panel content-panel stack"><PhotoEditor person={person} /><div className="detail-grid">
      <div><small>Prénom</small><strong>{person.first}</strong></div><div><small>Nom</small><strong>{person.last}</strong></div>
      <div><small>Identifiant</small><strong>{person.code}</strong></div><div><small>Matière</small><strong>{person.subject ?? "—"}</strong></div></div></section></>;
  const tabs = profile ? ["Profil", "Affichage"] : ["Établissement", "Apparence", "Notifications", "Affichage"];
  return <><PageHeader eyebrow="Préférences" title={profile ? "Mon profil" : "Paramètres"} description="Gérez les préférences de votre espace." />
    <div className="tabs">{tabs.map(t => <button key={t} className={tab === t ? "selected" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
    <form className="panel editor-panel" onSubmit={e => { e.preventDefault(); mutate(d => {
      if (profile) { const p = d.people.find(p => p.id === personId)!; p.first = values.first; p.last = values.last; }
      d.preferences = { ...d.preferences, ...(!profile ? { institution: values.institution, notifications: values.notifications } : {}),
        [`density-${personId}`]: values.density };
    }, "Préférences enregistrées."); }}>
      <h2>{tab}</h2><div className="form-grid">
        {tab === "Profil" ? <><Field label="Prénom"><input required value={values.first} onChange={e => setValues({ ...values, first: e.target.value })} /></Field><Field label="Nom"><input required value={values.last} onChange={e => setValues({ ...values, last: e.target.value })} /></Field><Field label="Identifiant"><input value={person.code} readOnly /></Field></>
          : tab === "Établissement" ? <Field label="Nom de l’établissement"><input value={values.institution} required onChange={e => setValues({ ...values, institution: e.target.value })} /></Field>
          : tab === "Notifications" ? <Field label="Préférence d’affichage"><select value={values.notifications} onChange={e => setValues({ ...values, notifications: e.target.value })}><option>Activées</option><option>Silencieuses</option></select></Field>
          : <Field label="Densité d’affichage"><select value={values.density} onChange={e => setValues({ ...values, density: e.target.value })}><option>Confortable</option><option>Compacte</option></select></Field>}
      </div><div className="form-actions"><button className="btn btn-primary">Enregistrer les préférences</button></div>
      <p className="muted">Profil · {role === "ADMIN" ? "Administration" : role === "TEACHER" ? "Enseignant" : "Étudiant"}</p>
    </form></>;
}

function parseCsv(text: string) {
  const rows: string[][] = []; let row: string[] = []; let value = ""; let quoted = false;
  const separator = text.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') { if (quoted && text[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && ch === separator) { row.push(value.trim()); value = ""; }
    else if (!quoted && (ch === "\n" || ch === "\r")) { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(value.trim()); if (row.some(Boolean)) rows.push(row); row = []; value = ""; }
    else value += ch;
  }
  if (quoted) throw new Error("Guillemets non fermés.");
  row.push(value.trim()); if (row.some(Boolean)) rows.push(row); return rows;
}
function ImportStudents({ onClose }: { onClose: () => void }) {
  const { data, mutate } = useDemo();
  const [rows, setRows] = useState<{ code: string; first: string; last: string; classId: string; error: string }[]>([]);
  const [error, setError] = useState("");
  async function read(file?: File) {
    if (!file) return;
    try {
      const parsed = parseCsv((await file.text()).replace(/^\uFEFF/, ""));
      if (parsed.shift()?.map(s => s.toLowerCase()).join(";") !== "matricule;prenom;nom;classe") throw new Error("En-têtes attendus : matricule;prenom;nom;classe.");
      const seen = new Set(data.people.map(p => p.code.toUpperCase()));
      setRows(parsed.map(([code = "", first = "", last = "", group = ""]) => {
        const classId = data.classes.find(c => c.name === group)?.id ?? "";
        const issue = !code || !first || !last ? "Champ manquant" : seen.has(code.toUpperCase()) ? "Matricule en doublon" : !classId ? "Classe inconnue" : "";
        if (!issue) seen.add(code.toUpperCase());
        return { code, first, last, classId, error: issue };
      })); setError("");
    } catch (e) { setRows([]); setError(e instanceof Error ? e.message : "Fichier illisible."); }
  }
  const valid = rows.filter(r => !r.error);
  function template() {
    const blob = new Blob(["matricule;prenom;nom;classe\nETU-99;Prénom;Nom;" + data.classes[0].name + "\n"], { type: "text/csv" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "modele-etudiants.csv"; a.click(); URL.revokeObjectURL(url);
  }
  return <Modal title="Importer des étudiants" onClose={onClose}><div className="stack"><button className="btn btn-outline" onClick={template}>Télécharger le modèle</button>
    <Field label="Fichier CSV"><input type="file" accept=".csv,text/csv" onChange={e => void read(e.target.files?.[0])} /></Field>
    {error && <p role="alert" className="field-error">{error}</p>}
    {rows.length > 0 && <><p>{valid.length} valide(s) · {rows.length - valid.length} invalide(s)</p>{rows.map((r, i) => <div className="resource-row" key={i}>{r.code || "Ligne " + (i + 2)} · {r.error || "Valide"}</div>)}</>}
    <button className="btn btn-primary" disabled={!valid.length} onClick={() => { mutate(d => valid.forEach(r => d.people.push({ id: uid("person"), code: r.code, first: r.first, last: r.last, classId: r.classId, role: "STUDENT", active: true })), "Import terminé."); onClose(); }}>Confirmer l’import</button>
  </div></Modal>;
}
