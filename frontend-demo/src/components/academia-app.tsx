"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, LockKeyhole, ShieldCheck, UserRound, UsersRound, X } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { identities, roleLabels, rolePaths, type Role } from "@/lib/types";
import { classNames, enrollExistingCourses } from "@/lib/demo-repository";
import { AppShell, BrandLogo } from "./app-shell";
import { AdminPages } from "./admin-pages";
import { Dashboard } from "./dashboard";
import { TeacherPages } from "./teacher-pages";
import { StudentPages } from "./student-pages";
import { Field, Modal, PageHeader } from "./ui";

export function AcademiaApp() {
  const path = usePathname();
  const { role, ready, toasts, dismiss } = useDemo();
  const segments = path.split("/").filter(Boolean).map(decodeURIComponent);
  const [prefix, ...parts] = segments;
  let content;
  if (!prefix) content = <Welcome />;
  else if (prefix === "connexion") content = <Login />;
  else if (prefix === "mot-de-passe") content = <PasswordPage />;
  else if (prefix === "rejoindre") content = <JoinPage token={parts[0] ?? ""} />;
  else {
    const requested = prefix === "admin" ? "ADMIN" : prefix === "enseignant" ? "TEACHER" : prefix === "etudiant" ? "STUDENT" : null;
    let page;
    if (!ready && prefix && requested !== role) page = <div className="loading-skeleton" aria-label="Chargement" />;
    else if (requested && requested !== role) page = <><PageHeader title="Espace différent" description="Ce profil de démonstration utilise un autre espace." /><Link className="btn btn-primary" href={rolePaths[role]}>Revenir à mon espace</Link></>;
    else if (!prefix) page = <Dashboard />;
    else if (!requested) page = <><PageHeader title="Page introuvable" description="Cette adresse ne correspond à aucun écran." /><Link className="btn btn-primary" href={rolePaths[role]}>Retour à mon espace</Link></>;
    else if (role === "ADMIN") page = parts.length ? <AdminPages parts={parts} /> : <Dashboard />;
    else if (role === "TEACHER") page = <TeacherPages parts={parts} />;
    else page = <StudentPages parts={parts} />;
    content = <AppShell><div key={path} className="page-enter">{page}</div></AppShell>;
  }
  return <>{content}<div className="toast-stack" aria-live="polite">{toasts.map(t => <div className={`toast toast-${t.tone}`} key={t.id}>
    {t.tone === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}<span>{t.message}</span><button aria-label="Fermer le message" onClick={() => dismiss(t.id)}><X size={16} /></button>
  </div>)}</div></>;
}
function Login() {
  const { data, chooseRole, notify } = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function enter(role: Role, personId?: string) {
    const id = personId ?? identities[role];
    chooseRole(role, id); notify("Profil de démonstration ouvert.", "info");
    const session = params.get("session");
    router.push(role === "STUDENT" && session && data.enrollments.some(e => e.studentId === id && e.sessionId === session) ? `/etudiant/session/${session}` : rolePaths[role]);
  }
  return <div className="login-layout">
    <section className="login-brand-panel"><BrandLogo /><div className="login-brand-content"><div className="hero-kicker"><span /> Plateforme institutionnelle</div>
      <h1>IRGIB Academia</h1><p>Le savoir organisé.<br />L’excellence partagée.</p></div><small>IRGIB AFRICA · NOVATECH</small></section>
    <section className="login-form-panel"><div className="login-inner"><div className="eyebrow">Bienvenue</div><h2>Connexion</h2><p>Accédez à votre espace institutionnel.</p>
      <form onSubmit={e => {
        e.preventDefault();
        const person = data.people.find(p => p.code.toLowerCase() === login.trim().toLowerCase() && p.active);
        if (!person || !password) { setError("Identifiant de démonstration inconnu ou champ manquant."); return; }
        if (person.role === "STUDENT" && !person.registered) { setError("Première connexion requise. Activez votre accès avec votre matricule ci-dessous."); return; }
        setBusy(true); window.setTimeout(() => { setBusy(false); enter(person.role, person.id); }, 250);
      }}>
        <Field label="Identifiant ou matricule"><input required value={login} onChange={e => setLogin(e.target.value)} placeholder="Votre identifiant" /></Field>
        <Field label="Mot de passe"><span className="password-input"><input required type={visible ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} /><button type="button" aria-label={visible ? "Masquer" : "Afficher"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></Field>
        <div className="login-options"><label><input type="checkbox" /> Se souvenir de moi</label><button type="button" className="text-link" onClick={() => setForgot(true)}>Mot de passe oublié ?</button></div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Ouverture…" : "Se connecter"} <ArrowRight size={16} /></button>
      </form>
      <div className="demo-access"><div className="section-kicker">Accès de démonstration</div><p>Ouvrez directement un profil fictif.</p>
        {(["ADMIN", "TEACHER", "STUDENT"] as Role[]).map(r => { const Icon = r === "ADMIN" ? ShieldCheck : r === "TEACHER" ? UsersRound : GraduationCap; return <button key={r} onClick={() => enter(r)}><Icon size={19} />{roleLabels[r]}<ArrowRight size={16} /></button>; })}
      </div>
      <Link className="text-link" href={`/?session=${encodeURIComponent(params.get("session") ?? "")}`}>Première connexion avec mon matricule <ArrowRight size={15} /></Link>
      <p className="muted">Mode de démonstration · aucune donnée transmise au serveur.</p>
    </div></section>
    {forgot && <Modal title="Mot de passe oublié" onClose={() => setForgot(false)}><p>Cette démonstration ne transmet aucun message. Dans un contexte institutionnel, contactez votre administration.</p><button className="btn btn-primary" onClick={() => setForgot(false)}>Compris</button></Modal>}
  </div>;
}
function Welcome() {
  const { data, mutate, chooseRole, notify } = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [personId, setPersonId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const person = data.people.find(p => p.id === personId);
  function verify(event: React.FormEvent) {
    event.preventDefault();
    const found = data.people.find(p => p.role === "STUDENT" && p.active && p.code.toLowerCase() === code.trim().toLowerCase());
    if (!found) { setError("Matricule non reconnu. Vérifiez votre matricule ou rapprochez-vous de l’administration de votre établissement."); return; }
    if (found.registered) { setError("Ce matricule est déjà inscrit. Utilisez la page de connexion."); return; }
    setPersonId(found.id); setError("");
  }
  function register(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8 || password !== confirmation) { setError("Choisissez au moins 8 caractères et confirmez le même mot de passe."); return; }
    mutate(d => {
      const p = d.people.find(p => p.id === personId)!; p.registered = true;
      enrollExistingCourses(d, personId);
    }, "Inscription simulée avec succès.");
    chooseRole("STUDENT", personId); setDone(true); setError("");
    const session = params.get("session");
    window.setTimeout(() => {
      const enrolled = session && data.enrollments.some(e => e.studentId === personId && e.sessionId === session);
      notify("Bienvenue dans votre espace de démonstration.");
      router.push(enrolled ? `/etudiant/session/${session}` : "/etudiant");
    }, 800);
  }
  return <div className="login-layout welcome-layout">
    <section className="login-brand-panel"><BrandLogo /><div className="login-brand-content">
      <div className="hero-kicker"><span /> Plateforme institutionnelle</div><h1>IRGIB Academia</h1><p>Le savoir organisé.<br />L’excellence partagée.</p>
    </div><small>IRGIB AFRICA · NOVATECH</small></section>
    <section className="login-form-panel"><div className="login-inner">
      <div className="eyebrow">Espace étudiant · Première connexion</div><h2>{done ? "Inscription confirmée" : person ? "Définir mon mot de passe" : "Bienvenue à l’Académie"}</h2>
      {done ? <div className="registration-success" role="status"><CheckCircle2 size={42} /> Ouverture de votre espace…</div> : !person ?
        <><p>Renseignez votre matricule pour activer votre accès étudiant.</p>
          <form onSubmit={verify}><Field label="Numéro matricule"><input required value={code} onChange={e => setCode(e.target.value)} placeholder="Ex. ETU-001" /></Field>
            {error && <p className="field-error" role="alert">{error}</p>}<button className="btn btn-primary">Vérifier mon matricule <ArrowRight size={16} /></button></form>
        </> : <><div className="registration-success"><CheckCircle2 size={24} /> Matricule confirmé · {person.first} {person.last}</div>
          <form onSubmit={register}><Field label="Nouveau mot de passe"><input required type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></Field>
            <Field label="Confirmer le mot de passe"><input required type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></Field>
            {error && <p className="field-error" role="alert">{error}</p>}<button className="btn btn-primary">Terminer l’inscription <ArrowRight size={16} /></button>
            <button type="button" className="btn btn-ghost" onClick={() => { setPersonId(""); setError(""); }}>Modifier le matricule</button></form></>}
      <div className="demo-access"><div className="section-kicker">Déjà inscrit</div><Link className="btn btn-outline" href={`/connexion?session=${encodeURIComponent(params.get("session") ?? "")}`}>Me connecter <ArrowRight size={16} /></Link></div>
      <p className="muted">Mode de démonstration · matricule fictif de départ ETU-001. Aucun mot de passe n’est conservé.</p>
    </div></section>
  </div>;
}
function PasswordPage() {
  const { notify, role } = useDemo();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  return <div className="standalone-page"><BrandLogo /><section className="panel editor-panel"><PageHeader title="Changer le mot de passe" description="Simulation locale du changement de mot de passe." />
    <form onSubmit={e => { e.preventDefault(); if (password.length < 8 || password !== confirmation) { setError("Utilisez au moins 8 caractères et confirmez le même mot de passe."); return; } notify("Changement simulé. Aucun mot de passe conservé."); router.push(rolePaths[role]); }}>
      <div className="stack"><Field label="Mot de passe actuel"><input required type="password" value={current} onChange={e => setCurrent(e.target.value)} /></Field>
        <Field label="Nouveau mot de passe"><input required type="password" value={password} onChange={e => setPassword(e.target.value)} /></Field>
        <div className="info-box">Robustesse simulée · {password.length >= 12 ? "Élevée" : password.length >= 8 ? "Acceptable" : "À compléter"} · 8 caractères minimum</div>
        <Field label="Confirmation"><input required type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></Field>
        {error && <p className="field-error" role="alert">{error}</p>}<button className="btn btn-primary"><LockKeyhole size={16} /> Confirmer</button></div>
    </form></section></div>;
}
function JoinPage({ token }: { token: string }) {
  const { data, role, personId } = useDemo();
  const router = useRouter();
  const session = data.sessions.find(s => s.token === token && !["Annulée", "Archivée"].includes(s.status));
  const course = data.courses.find(c => c.id === session?.courseId);
  const enrolled = session && role === "STUDENT" && data.enrollments.some(e => e.sessionId === session.id && e.studentId === personId);
  return <div className="standalone-page"><BrandLogo /><section className="panel editor-panel"><PageHeader eyebrow="Lien de démonstration" title={course?.title ?? "Lien indisponible"} description={session ? "Présentation de la session pédagogique." : "Ce lien est invalide ou la session n’est plus disponible."} />
    {session && <><p>Enseignant · {data.people.find(p => p.id === session.teacherId)?.first} {data.people.find(p => p.id === session.teacherId)?.last}</p>
      <p>Classes · {classNames(data, session.classIds)}</p>
      <p>Durée · {session.duration} minutes</p><p>Ouverture · {session.opens.replace("T", " à ")} · Clôture · {session.closes.replace("T", " à ")}</p>
      <p>{enrolled ? "Votre profil étudiant a accès à ce cours." : "Connectez-vous avec votre profil étudiant pour accéder au cours."}</p>
      <button className="btn btn-primary" onClick={() => router.push(enrolled ? `/etudiant/session/${session.id}` : `/connexion?session=${session.id}`)}>{enrolled ? "Accéder au cours" : "Me connecter pour accéder au cours"} <ArrowRight size={16} /></button>
      {!enrolled && <Link className="btn btn-outline" href={`/?session=${session.id}`}>Première connexion</Link>}</>}
    {!session && <Link className="btn btn-outline" href="/connexion"><UserRound size={16} /> Retour à la connexion</Link>}
  </section></div>;
}
