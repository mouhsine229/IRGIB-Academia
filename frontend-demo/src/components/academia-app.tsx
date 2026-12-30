"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, UserRound, X } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { rolePaths } from "@/lib/types";
import { classNames } from "@/lib/demo-repository";
import { getSupabaseClient } from "@/lib/supabase/client";
import { AppShell, BrandLogo, ThemeToggle } from "./app-shell";
import { AdminPages } from "./admin-pages";
import { Dashboard } from "./dashboard";
import { TeacherPages } from "./teacher-pages";
import { StudentPages } from "./student-pages";
import { Field, Modal, PageHeader } from "./ui";

export function AcademiaApp() {
  const path = usePathname();
  const { data, role, personId, ready, authenticated, toasts, dismiss } = useDemo();
  const identityReady = Boolean(personId && data.people.some(person => person.id === personId && person.role === role));
  const segments = path.split("/").filter(Boolean).map(decodeURIComponent);
  const [prefix, ...parts] = segments;
  const [launching, setLaunching] = useState(false);
  useEffect(() => {
    const launchKey = "irgib-academia-launch-complete";
    try {
      if (window.sessionStorage.getItem(launchKey) === "1") return;
    } catch { /* Storage may be unavailable; the first visit still gets its intro. */ }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let finishTimer: number | undefined;
    const startTimer = window.setTimeout(() => {
      setLaunching(true);
      finishTimer = window.setTimeout(() => {
        setLaunching(false);
        try { window.sessionStorage.setItem(launchKey, "1"); } catch { /* The intro still completes for this mount. */ }
      }, reduced ? 80 : 1450);
    }, 0);
    return () => { window.clearTimeout(startTimer); if (finishTimer !== undefined) window.clearTimeout(finishTimer); };
  }, []);
  let content;
  if (!prefix) content = <Welcome />;
  else if (prefix === "connexion") content = <LegacyConnectionRedirect />;
  else if (prefix === "enseignant" && parts[0] === "activation") content = <TeacherActivation />;
  else if (prefix === "mot-de-passe") content = <PasswordPage />;
  else if (prefix === "rejoindre") content = <JoinPage token={parts[0] ?? ""} />;
  else {
    const requested = prefix === "admin" ? "ADMIN" : prefix === "enseignant" ? "TEACHER" : prefix === "etudiant" ? "STUDENT" : null;
    let page;
    if (!ready) page = <div className="loading-skeleton" aria-label="Chargement" />;
    else if (requested && !authenticated) page = <Login audience={requested} />;
    else if (requested && requested !== role) page = <Login audience={requested} />;
    else if (requested && !identityReady) page = <ProfileUnavailable />;
    else if (!prefix) page = <Dashboard />;
    else if (!requested) page = <><PageHeader title="Page introuvable" description="Cette adresse ne correspond à aucun écran." /><Link className="btn btn-primary" href={rolePaths[role]}>Retour à mon espace</Link></>;
    else if (role === "ADMIN") page = parts.length ? <AdminPages parts={parts} /> : <Dashboard />;
    else if (role === "TEACHER") page = <TeacherPages parts={parts} />;
    else page = <StudentPages parts={parts} />;
    content = requested && (!authenticated || requested !== role || !identityReady) ? page : <AppShell><div key={path} className="page-enter">{page}</div></AppShell>;
  }
  return <>{content}{launching && <div className="launch-screen" role="status" aria-live="polite" aria-label="Chargement d’IRGIB Academia">
    <div className="launch-orbit launch-orbit-one" /><div className="launch-orbit launch-orbit-two" />
    <div className="launch-content"><BrandLogo compact /><span className="launch-rule" /><strong>IRGIB <span>ACADEMIA</span></strong><small>Le savoir organisé. L’excellence partagée.</small></div>
  </div>}<div className="toast-stack" aria-live="polite">{toasts.map(t => <div className={`toast toast-${t.tone}`} key={t.id}>
    {t.tone === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}<span>{t.message}</span><button aria-label="Fermer le message" onClick={() => dismiss(t.id)}><X size={16} /></button>
  </div>)}</div></>;
}
function ProfileUnavailable() {
  return <main className="login-boot" role="alert"><strong>Profil institutionnel indisponible</strong><p>Votre session est ouverte, mais votre profil n’a pas pu être chargé. Contactez l’administration de votre établissement.</p></main>;
}
function LegacyConnectionRedirect() {
  const router = useRouter();
  const params = useSearchParams();
  const session = params.get("session");
  useEffect(() => {
    router.replace(session ? `/etudiant?session=${encodeURIComponent(session)}` : "/etudiant");
  }, [router, session]);
  return <div className="login-boot" role="status">Redirection vers la connexion étudiante…</div>;
}
function Login({ audience }: { audience?: "ADMIN" | "TEACHER" | "STUDENT" }) {
  const { signIn } = useDemo();
  const path = usePathname();
  const params = useSearchParams();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const copy = audience === "ADMIN"
    ? { className: "login-admin", eyebrow: "Accès institutionnel", title: "Espace administration", description: "Pilotez les cours, les classes et la vie pédagogique de l’établissement.", field: "Adresse e-mail institutionnelle", placeholder: "nom@irgib.africa", firstConnection: false }
    : audience === "TEACHER"
      ? { className: "login-teacher", eyebrow: "Espace pédagogique", title: "Espace enseignant", description: "Retrouvez vos cours, vos sessions et le suivi de vos étudiants.", field: "Identifiant enseignant", placeholder: "Identifiant transmis par l’administration", firstConnection: true }
      : audience === "STUDENT"
        ? { className: "login-student", eyebrow: "Espace étudiant", title: "Espace étudiant", description: "Accédez à vos cours, vos travaux et vos résultats.", field: "Adresse e-mail ou matricule", placeholder: "Votre adresse e-mail ou matricule", firstConnection: true }
        : { className: "login-generic", eyebrow: "Bienvenue", title: "Connexion", description: "Accédez à votre espace institutionnel.", field: "Adresse e-mail ou matricule", placeholder: "Votre identifiant", firstConnection: true };
  return <div className={`login-layout ${copy.className}`}><ThemeToggle floating />
    {audience !== "ADMIN" && <section className="login-brand-panel"><BrandLogo /><div className="login-brand-content"><div className="hero-kicker"><span /> Plateforme institutionnelle</div>
      <h1>{audience === "TEACHER" ? "Enseignement" : "IRGIB Academia"}</h1>
      <p>{audience === "TEACHER" ? <>Vos cours.<br />Vos étudiants. Votre suivi.</> : <>Le savoir organisé.<br />L’excellence partagée.</>}</p></div><small>IRGIB AFRICA · NOVATECH</small></section>}
    <section className={`login-form-panel ${audience === "ADMIN" ? "admin-login-form-panel" : ""}`}><div className="login-inner">{audience === "ADMIN" && <div className="admin-login-brand"><BrandLogo variant="light" /></div>}<div className="eyebrow">{copy.eyebrow}</div><h2>{audience === "ADMIN" ? "Connexion administrateur" : copy.title}</h2><p>{audience === "ADMIN" ? "Accès réservé à l’équipe d’administration." : copy.description}</p>
      <form onSubmit={e => {
        e.preventDefault();
        if (audience === "ADMIN" && !login.includes("@")) { setError("Utilisez l’adresse e-mail de l’administration."); return; }
        if (audience === "TEACHER" && !login.includes("@") && !/^ENS-[A-F0-9]{16}$/i.test(login)) { setError("Utilisez l’adresse e-mail institutionnelle de l’enseignant."); return; }
        setBusy(true); setError("");
        void signIn(login, password, audience).then(role => {
          const session = params.get("session");
          const destination = role === "STUDENT" && session
            ? `/etudiant/session/${encodeURIComponent(session)}`
            : rolePaths[role];
          // signIn has already placed the profile and role in the shared
          // context. Keep the current document for the normal same-space
          // transition so the dashboard renders from that ready state instead
          // of immediately racing a second Supabase session read on reload.
          if (destination !== path) window.location.replace(destination);
        }).catch(reason => {
          setError(reason instanceof Error ? reason.message : "Connexion impossible. Réessayez.");
        }).finally(() => setBusy(false));
      }}>
        <Field label={copy.field}><input required type={audience === "ADMIN" ? "email" : "text"} value={login} onChange={e => setLogin(e.target.value)} placeholder={copy.placeholder} autoComplete="username" /></Field>
        <Field label="Mot de passe"><span className="password-input"><input required type={visible ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} /><button type="button" aria-label={visible ? "Masquer" : "Afficher"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></Field>
        <div className="login-options"><label><input type="checkbox" /> Se souvenir de moi</label><button type="button" className="text-link" onClick={() => setForgot(true)}>Mot de passe oublié ?</button></div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy} aria-busy={busy}>{busy ? "Ouverture…" : "Se connecter"} <ArrowRight size={16} /></button>
      </form>
      {copy.firstConnection && <Link className="text-link" href={audience === "TEACHER" ? "/enseignant/activation" : `/?session=${encodeURIComponent(params.get("session") ?? "")}`}>{audience === "TEACHER" ? "Première connexion avec mon identifiant enseignant" : "Première connexion avec mon matricule"} <ArrowRight size={15} /></Link>}
    </div></section>
    {forgot && <Modal title="Mot de passe oublié" onClose={() => setForgot(false)}><p>Pour réinitialiser votre mot de passe, contactez l’administration de votre établissement.</p><button className="btn btn-primary" onClick={() => setForgot(false)}>Compris</button></Modal>}
  </div>;
}
function TeacherActivation() {
  const router = useRouter();
  const { notify } = useDemo();
  const [teacherId, setTeacherId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function activate(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8 || password.length > 128 || password !== confirmation) {
      setError("Choisissez un mot de passe d’au moins 8 caractères et confirmez-le."); return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/activate-teacher", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherId: teacherId.trim(), password }),
      });
      const result = await response.json() as { accessToken?: string; refreshToken?: string; error?: string };
      if (!response.ok || !result.accessToken || !result.refreshToken) throw new Error(result.error ?? "Activation impossible.");
      const { error: sessionError } = await getSupabaseClient().auth.setSession({ access_token: result.accessToken, refresh_token: result.refreshToken });
      if (sessionError) throw sessionError;
      notify("Compte enseignant activé.");
      router.push("/enseignant");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Activation temporairement indisponible.");
    } finally { setBusy(false); }
  }
  return <div className="login-layout login-teacher"><ThemeToggle floating />
    <section className="login-brand-panel"><BrandLogo /><div className="login-brand-content"><div className="hero-kicker"><span /> Espace pédagogique</div>
      <h1>Première connexion</h1><p>Activez votre accès enseignant avec l’identifiant reçu de l’administration.</p></div><small>IRGIB AFRICA · NOVATECH</small></section>
    <section className="login-form-panel"><div className="login-inner"><div className="eyebrow">Activation du compte enseignant</div><h2>Définir mon mot de passe</h2><p>L’identifiant a été créé lors de votre ajout par l’administration.</p>
      <form onSubmit={event => void activate(event)}>
        <Field label="Identifiant reçu de l’administration"><input required value={teacherId} onChange={event => setTeacherId(event.target.value.toUpperCase())} placeholder="ENS-…" autoComplete="username" /></Field>
        <Field label="Nouveau mot de passe"><input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></Field>
        <Field label="Confirmer le mot de passe"><input required type="password" maxLength={128} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></Field>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy} aria-busy={busy}>{busy ? "Activation…" : "Activer mon compte"} <ArrowRight size={16} /></button>
      </form>
      <Link className="text-link" href="/enseignant">Retour à la connexion enseignant</Link>
    </div></section>
  </div>;
}
function Welcome() {
  const { notify } = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [personId, setPersonId] = useState("");
  const person = personId;
  const [verifiedName, setVerifiedName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/verify-student", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ matricule: code.trim() }) });
      const result = await response.json() as { firstName?: string; lastName?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Matricule non reconnu. Vérifiez-le ou rapprochez-vous de l’administration.");
      setVerifiedName([result.firstName, result.lastName].filter(Boolean).join(" "));
      setPersonId(code.trim());
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Vérification temporairement indisponible."); }
    finally { setBusy(false); }
  }
  async function register(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8 || password !== confirmation) { setError("Choisissez au moins 8 caractères et confirmez le même mot de passe."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/activate-student", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ matricule: personId, password }) });
      const result = await response.json() as { accessToken?: string; refreshToken?: string; error?: string };
      if (!response.ok || !result.accessToken || !result.refreshToken) throw new Error(result.error || "Activation impossible.");
      const { error: sessionError } = await getSupabaseClient().auth.setSession({ access_token: result.accessToken, refresh_token: result.refreshToken });
      if (sessionError) throw sessionError;
      setDone(true); notify("Inscription confirmée.");
      const session = params.get("session");
      router.push(session ? `/etudiant/session/${session}` : "/etudiant");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Activation temporairement indisponible."); }
    finally { setBusy(false); }
  }
  return <div className="login-layout welcome-layout"><ThemeToggle floating />
    <section className="login-brand-panel"><BrandLogo /><div className="login-brand-content">
      <div className="hero-kicker"><span /> Plateforme institutionnelle</div><h1>IRGIB Academia</h1><p>Le savoir organisé.<br />L’excellence partagée.</p>
    </div><small>IRGIB AFRICA · NOVATECH</small></section>
    <section className="login-form-panel"><div className="login-inner">
      <div className="eyebrow">Espace étudiant · Première connexion</div><h2>{done ? "Inscription confirmée" : person ? "Définir mon mot de passe" : "Bienvenue à l’Académie"}</h2>
      {done ? <div className="registration-success" role="status"><CheckCircle2 size={42} /> Ouverture de votre espace…</div> : !person ?
        <><p>Renseignez votre matricule pour activer votre accès étudiant.</p>
          <form onSubmit={verify}><Field label="Numéro matricule"><input required value={code} onChange={e => setCode(e.target.value)} placeholder="Votre numéro matricule" /></Field>
            {error && <p className="field-error" role="alert">{error}</p>}<button className="btn btn-primary" disabled={busy} aria-busy={busy}>{busy ? "Vérification…" : "Vérifier mon matricule"} <ArrowRight size={16} /></button></form>
        </> : <><div className="registration-success"><CheckCircle2 size={24} /> Matricule confirmé{verifiedName ? ` · ${verifiedName}` : ""}</div>
          <form onSubmit={register}><Field label="Nouveau mot de passe"><input required type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></Field>
            <Field label="Confirmer le mot de passe"><input required type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></Field>
            {error && <p className="field-error" role="alert">{error}</p>}<button className="btn btn-primary" disabled={busy} aria-busy={busy}>{busy ? "Activation…" : "Terminer l’inscription"} <ArrowRight size={16} /></button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setPersonId(""); setVerifiedName(""); setError(""); }}>Modifier le matricule</button></form></>}
      <div className="demo-access"><div className="section-kicker">Déjà inscrit</div><Link className="btn btn-outline" href={`/etudiant${params.get("session") ? `?session=${encodeURIComponent(params.get("session")!)}` : ""}`}>Me connecter <ArrowRight size={16} /></Link></div>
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
  const [busy, setBusy] = useState(false);
  async function savePassword(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (password.length < 8 || password !== confirmation) { setError("Utilisez au moins 8 caractères et confirmez le même mot de passe."); return; }
    if (!current) { setError("Saisissez votre mot de passe actuel."); return; }
    setBusy(true);
    try {
      const client = getSupabaseClient();
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError || !user?.email) throw new Error("La session a expiré. Recommencez depuis le lien reçu par e-mail.");
      const { error: verifyError } = await client.auth.signInWithPassword({ email: user.email, password: current });
      if (verifyError) throw new Error("Le mot de passe actuel est incorrect.");
      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) throw updateError;
      notify("Mot de passe mis à jour.");
      router.push(rolePaths[role]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Mise à jour du mot de passe impossible."); }
    finally { setBusy(false); }
  }
  return <div className="standalone-page"><BrandLogo variant="light" /><section className="panel editor-panel"><PageHeader title="Changer le mot de passe" description="Saisissez votre mot de passe actuel puis choisissez un nouveau mot de passe." />
    <form onSubmit={event => void savePassword(event)}>
      <div className="stack"><Field label="Mot de passe actuel"><input required type="password" autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)} /></Field>
        <Field label="Nouveau mot de passe"><input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></Field>
        <div className="info-box">8 caractères minimum.</div>
        <Field label="Confirmation"><input required minLength={8} type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></Field>
        {error && <p className="field-error" role="alert">{error}</p>}<button className="btn btn-primary" disabled={busy} aria-busy={busy}><LockKeyhole size={16} /> {busy ? "Mise à jour…" : "Confirmer"}</button></div>
    </form></section></div>;
}
function JoinPage({ token }: { token: string }) {
  const { data, role, personId } = useDemo();
  const router = useRouter();
  const session = data.sessions.find(s => s.token === token && !["Annulée", "Archivée"].includes(s.status));
  const course = data.courses.find(c => c.id === session?.courseId);
  const enrolled = session && role === "STUDENT" && data.enrollments.some(e => e.sessionId === session.id && e.studentId === personId);
  return <div className="standalone-page"><BrandLogo variant="light" /><section className="panel editor-panel"><PageHeader eyebrow="Accès au cours" title={course?.title ?? "Lien indisponible"} description={session ? "Présentation de la session pédagogique." : "Ce lien est invalide ou la session n’est plus disponible."} />
    {session && <><p>Enseignant · {data.people.find(p => p.id === session.teacherId)?.first} {data.people.find(p => p.id === session.teacherId)?.last}</p>
      <p>Classes · {classNames(data, session.classIds)}</p>
      <p>Durée · {session.duration} minutes</p><p>Ouverture · {session.opens.replace("T", " à ")} · Clôture · {session.closes.replace("T", " à ")}</p>
      <p>{enrolled ? "Votre profil étudiant a accès à ce cours." : "Connectez-vous avec votre profil étudiant pour accéder au cours."}</p>
      <button className="btn btn-primary" onClick={() => router.push(enrolled ? `/etudiant/session/${session.id}` : `/etudiant?session=${encodeURIComponent(session.id)}`)}>{enrolled ? "Accéder au cours" : "Me connecter pour accéder au cours"} <ArrowRight size={16} /></button>
      {!enrolled && <Link className="btn btn-outline" href={`/?session=${session.id}`}>Première connexion</Link>}</>}
    {!session && <Link className="btn btn-outline" href="/etudiant"><UserRound size={16} /> Retour à la connexion étudiante</Link>}
  </section></div>;
}
