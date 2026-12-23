"use client";

import { useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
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
  const { mutate } = useDemo();
  const [open, setOpen] = useState(false);
  if (kind === "student") return <>
    <button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={17} />Ajouter un étudiant</button>
    {open && <FormationEditor onClose={() => setOpen(false)} />}</>;
  const fields: FormField[] = [
    { key: "first", label: "Prénom", required: true }, { key: "last", label: "Nom", required: true },
    { key: "code", label: "Matricule", required: true }, { key: "email", label: "Adresse e-mail institutionnelle", type: "email", required: true },
    { key: "password", label: "Mot de passe initial", type: "password", required: true }, { key: "subject", label: "Matière", required: true },
  ];
  return <><button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={17} />Ajouter un enseignant</button>
    {open && <DemoForm title="Ajouter un enseignant" fields={fields} onClose={() => setOpen(false)} onSave={v => mutate(d => {
      d.people.push({ id: uid("person"), first: v.first, last: v.last, code: v.code, email: v.email, initialPassword: v.password, role: "TEACHER", active: true, subject: v.subject });
    }, "Enseignant ajouté.")} />}</>;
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
