"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Camera, FileUp, UserRound, X } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { loadDemoFile, saveDemoFile } from "@/lib/demo-files";
import { uid } from "@/lib/demo-repository";
import { fileError, fileSize, photoPolicy } from "@/lib/file-policy";
import type { Person, Resource } from "@/lib/types";

export function TeacherAvatar({ person, size = 42 }: { person?: Person; size?: number }) {
  const [url, setUrl] = useState("");
  const key = person?.photo?.fileKey;
  useEffect(() => {
    if (!key) return;
    let active = true;
    let objectUrl = "";
    void loadDemoFile(key, "teacher-photos").then(blob => {
      if (!active || !blob) return;
      objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
    }).catch(() => { if (active) setUrl(""); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [key]);
  return <span className="teacher-avatar" style={{ width: size, height: size }} aria-label={url ? "Photo de profil" : "Photo à ajouter"}>
    {url && key ? <Image src={url} alt="Photo de profil" width={size} height={size} unoptimized /> : <UserRound size={Math.round(size * .52)} />}
  </span>;
}

export function PhotoEditor({ person, onSaved }: { person: Person; onSaved?: () => void }) {
  const { mutate } = useDemo();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  function choose(next?: File) {
    if (!next) return;
    const issue = fileError(next, photoPolicy);
    if (issue) { setError(issue); return; }
    setFile(next); setPreview(URL.createObjectURL(next)); setError("");
  }
  async function save() {
    if (!file) return;
    setBusy(true);
    try {
      const key = uid("photo");
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = `${person.id}/${key}-${safeName}`;
      await saveDemoFile("teacher-photos", path, file);
      const photo: Resource = { id: key, fileKey: path, bucket: "teacher-photos", name: file.name, type: file.type, size: file.size };
      const saved = await mutate(d => { d.people.find(p => p.id === person.id)!.photo = photo; }, "Photo enregistrée.");
      if (!saved) throw new Error("La photo n’a pas pu être enregistrée au profil.");
      setFile(null); setPreview(""); setError(""); onSaved?.();
    } catch { setError("Impossible d’enregistrer la photo."); }
    finally { setBusy(false); }
  }
  return <div className="photo-editor">
    <div className="photo-preview">{preview ? <Image src={preview} alt="Aperçu de la photo" width={90} height={90} unoptimized /> : <TeacherAvatar person={person} size={90} />}</div>
    <div className="stack"><strong>Photo de profil</strong><small className="muted">{photoPolicy.label}</small>
      <label className="btn btn-outline file-button"><Camera size={16} /> {person.photo || file ? "Remplacer la photo" : "Importer une photo"}
        <input type="file" accept={photoPolicy.accept} onClick={e => { e.currentTarget.value = ""; }} onChange={e => choose(e.target.files?.[0])} /></label>
      {file && <><small>{file.name} · {fileSize(file.size)}</small><div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={() => void save()}>{busy ? "Enregistrement…" : "Enregistrer la photo"}</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setFile(null); setPreview(""); }}><X size={15} /> Annuler</button>
      </div></>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  </div>;
}

export function FileDrop({ accept, hint, onFile, multiple = false }: {
  accept: string; hint: string; onFile: (files: File[]) => void; multiple?: boolean;
}) {
  return <label className="dropzone file-drop" onDragOver={e => e.preventDefault()} onDrop={e => {
    e.preventDefault(); onFile(Array.from(e.dataTransfer.files));
  }}><FileUp size={28} /><strong>Choisir {multiple ? "des fichiers" : "un document"}</strong>
    <span>ou glisser-déposer ici</span><small>{hint}</small>
    <input type="file" accept={accept} multiple={multiple} onChange={e => {
      onFile(Array.from(e.target.files ?? [])); e.target.value = "";
    }} />
  </label>;
}
