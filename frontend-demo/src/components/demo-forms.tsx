"use client";

import { useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { getSupabaseClient } from "@/lib/supabase/client";
import { enrollExistingCourses, uid } from "@/lib/demo-repository";
import { programCycles, programs, programYears } from "@/lib/programs";
import type { Cycle } from "@/lib/types";
import { Field, Modal } from "./ui";

export function LinkShare({ token }: { token: string }) {
  const { notify } = useDemo();
  const [value, setValue] = useState(`/rejoindre/${token}`);
  const input = useRef<HTMLInputElement>(null);
  async function copy() {
    const link = new URL(`/rejoindre/${token}`, window.location.origin).href;
    setValue(link);
    try { await navigator.clipboard.writeText(link); notify("Lien du cours copié."); }
    catch { input.current?.select(); notify("Copie impossible. Sélectionnez le lien manuellement.", "error"); }
  }
  return <div className="share-field"><input ref={input} aria-label="Lien du cours" value={value} readOnly onFocus={e => e.currentTarget.select()} /><button className="btn btn-outline" onClick={() => void copy()}>Copier le lien</button></div>;
}

type FormField = { key: string; label: string; options?: { value: string; label: string }[]; type?: string; required?: boolean };
export function DemoForm({ title, fields, initial = {}, onSave, onClose }: {
  title: string; fields: FormField[]; initial?: Record<string, string>; onSave: (values: Record<string, string>) => void | boolean | Promise<void | boolean>; onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <Modal title={title} onClose={onClose}><form onSubmit={e => {
    e.preventDefault(); setBusy(true); setError("");
    void Promise.resolve(onSave(values)).then(result => { if (result === false) throw new Error("Enregistrement impossible. Vérifiez les informations et réessayez."); onClose(); })
      .catch(reason => setError(reason instanceof Error ? reason.message : "Enregistrement impossible."))
      .finally(() => setBusy(false));
  }}>
    <div className="stack">{fields.map(f => <Field key={f.key} label={f.label + (f.required ? " *" : "")}>
      {f.options ? <select required={f.required} value={values[f.key] ?? ""} onChange={e => setValues({ ...values, [f.key]: e.target.value })}><option value="">Sélectionner</option>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : <input type={f.type ?? "text"} required={f.required} value={values[f.key] ?? ""} onChange={e => setValues({ ...values, [f.key]: e.target.value })} />}
    </Field>)}</div>{error && <p className="field-error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Annuler</button><button className="btn btn-primary" type="submit" disabled={busy}><Check size={16} /> {busy ? "Enregistrement…" : "Enregistrer"}</button></div>
  </form></Modal>;
}
export function CreateEntityButton({ kind }: { kind: "student" | "teacher" }) {
  const [open, setOpen] = useState(false);
  if (kind === "student") return <>
    <button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={17} />Ajouter un étudiant</button>
    {open && <FormationEditor onClose={() => setOpen(false)} />}</>;
  return <CreateTeacherButton />;
}
function CreateTeacherButton() {
  const { mutate } = useDemo();
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  async function create(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const { data: { session } } = await getSupabaseClient().auth.getSession();
      if (!session) throw new Error("Session d’administration absente.");
      const response = await fetch("/api/admin/create-teacher", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ firstName: first.trim(), lastName: last.trim(), email: email.trim(), subject: subject.trim() }),
      });
      const result = await response.json() as { teacherId?: string; error?: string };
      if (!response.ok || !result.teacherId) throw new Error(result.error ?? "Création du compte enseignant impossible.");
      setTeacherId(result.teacherId);
      const refreshed = await mutate(() => {});
      if (!refreshed) setError("Identifiant créé. Rechargez l’espace administration pour actualiser la liste.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Création impossible."); }
    finally { setBusy(false); }
  }
  async function copyId() {
    try { await navigator.clipboard.writeText(teacherId); setCopied(true); }
    catch { setError("Copie indisponible. Sélectionnez l’identifiant et copiez-le manuellement."); }
  }
  return <><button className="btn btn-primary" onClick={() => { setOpen(true); setTeacherId(""); setError(""); setCopied(false); }}><Plus size={17} />Ajouter un enseignant</button>
    {open && <Modal title={teacherId ? "Compte enseignant créé" : "Ajouter un enseignant"} onClose={() => setOpen(false)}>
      {teacherId ? <div className="stack">
        <div className="registration-success">Le professeur devra utiliser cet identifiant pour activer son compte et définir son propre mot de passe.</div>
        <Field label="Identifiant enseignant"><input readOnly value={teacherId} onFocus={event => event.currentTarget.select()} /></Field>
        <p className="info-box">Transmettez cet identifiant directement à l’enseignant. Son adresse de connexion est <strong>/enseignant</strong>.</p>
        {error && <p className="field-error" role="status">{error}</p>}
        <div className="form-actions"><button className="btn btn-outline" type="button" onClick={() => void copyId()}>{copied ? "Identifiant copié" : "Copier l’identifiant"}</button><button className="btn btn-primary" onClick={() => setOpen(false)}>Terminer</button></div>
      </div> : <form className="stack" onSubmit={event => void create(event)}>
        <Field label="Prénom *"><input required value={first} onChange={event => setFirst(event.target.value)} /></Field>
        <Field label="Nom *"><input required value={last} onChange={event => setLast(event.target.value)} /></Field>
        <Field label="Adresse e-mail institutionnelle *"><input required type="email" value={email} onChange={event => setEmail(event.target.value)} /></Field>
        <Field label="Matière *"><input required value={subject} onChange={event => setSubject(event.target.value)} /></Field>
        <p className="info-box">L’identifiant sera généré automatiquement. Aucun mot de passe n’est demandé ici.</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="form-actions"><button type="button" className="btn btn-outline" onClick={() => setOpen(false)} disabled={busy}>Annuler</button><button className="btn btn-primary" disabled={busy}>{busy ? "Création…" : "Créer le compte et générer l’identifiant"}</button></div>
      </form>}
    </Modal>}</>;
}
function FormationEditor({ onClose }: { onClose: () => void }) {
  const { data, mutate } = useDemo();
  const [cycle, setCycle] = useState<Cycle | "">("Licence");
  const [program, setProgram] = useState<string>(programs[0]);
  const [level, setLevel] = useState(1);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const target = data.classes.find(c => c.cycle === cycle && c.program === program && c.yearLevel === level);
  return <Modal title="Ajouter un étudiant" onClose={onClose}>
    <form className="stack" onSubmit={e => {
      e.preventDefault();
      if (!target || data.people.some(p => p.code.toLowerCase() === code.trim().toLowerCase())) {
        setError("Choisissez une formation existante et un matricule unique."); return;
      }
      mutate(d => {
        const id = uid("person");
        d.people.push({ id, first: first.trim(), last: last.trim(), code: code.trim(), role: "STUDENT", active: true, registered: false, classId: target!.id });
        enrollExistingCourses(d, id);
      }, "Élément créé.");
      onClose();
    }}>
      <Field label="Prénom *"><input required value={first} onChange={e => setFirst(e.target.value)} /></Field>
      <Field label="Nom *"><input required value={last} onChange={e => setLast(e.target.value)} /></Field>
      <Field label="Matricule *"><input required value={code} onChange={e => setCode(e.target.value)} /></Field>
      <Field label="Filière"><select value={program} onChange={e => { setProgram(e.target.value); setCycle(""); setLevel(0); }}>{programs.map(p => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Cycle"><select required value={cycle} onChange={e => { setCycle(e.target.value as Cycle | ""); setLevel(0); }}><option value="">Choisir un cycle</option>{programCycles(program).map(c => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Année d’étude"><select required disabled={!cycle} value={level || ""} onChange={e => setLevel(Number(e.target.value))}><option value="">Choisir une année</option>{(cycle ? programYears(program, cycle) : []).map(n => <option value={n} key={n}>{cycle} {n}</option>)}</select></Field>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="btn btn-primary">Enregistrer</button>
    </form>
  </Modal>;
}
