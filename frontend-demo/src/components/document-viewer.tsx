"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, Eye, FileText, ExternalLink } from "lucide-react";
import type { Resource } from "@/lib/types";
import { loadDemoFile } from "@/lib/demo-files";
import { fileSize } from "@/lib/file-policy";
import { TrackedVideo } from "./tracked-video";
import { useDemo } from "@/lib/demo-store";
import { readOfflineFile, saveOfflineFile } from "@/lib/offline-files";

export function DocumentViewer({ resource, compact = false, videoWatchKey, onVideoVerified }: {
  resource: Resource; compact?: boolean; videoWatchKey?: string; onVideoVerified?: (verified: boolean) => void;
}) {
  const { personId } = useDemo();
  const [url, setUrl] = useState(resource.preview ?? "");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(!compact);
  const [loadedFile, setLoadedFile] = useState<Blob | null>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  const [offlineBusy, setOfflineBusy] = useState(false);
  useEffect(() => {
    if (!resource.fileKey) return;
    let objectUrl = "";
    let active = true;
    void (async () => {
      const offline = resource.bucket === "course-materials" ? await readOfflineFile(personId, resource.id).catch(() => null) : null;
      const file = offline ?? await loadDemoFile(resource.fileKey!, resource.bucket ?? "course-materials");
      if (!active) return;
      if (!file) { setError("Le document est introuvable."); return; }
      setLoadedFile(file); setOfflineReady(Boolean(offline));
      objectUrl = URL.createObjectURL(file); setUrl(objectUrl);
    })().catch(() => { if (active) setError("Impossible de lire le document. Vérifiez vos droits ou réessayez."); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [personId, resource.fileKey, resource.id, resource.bucket]);
  async function prepareOffline() {
    if (!loadedFile || !resource.fileKey || resource.bucket !== "course-materials") return;
    if (loadedFile.size > 300 * 1024 * 1024) { setError("Ce fichier dépasse la limite de 300 Mo pour le stockage hors ligne."); return; }
    setOfflineBusy(true); setError("");
    try { await saveOfflineFile(personId, resource.id, loadedFile); setOfflineReady(true); }
    catch { setError("Le navigateur a refusé le stockage hors ligne. Vérifiez l’espace disponible."); }
    finally { setOfflineBusy(false); }
  }
  return <div className="document-viewer">
    <div className="resource-row"><FileText size={20} /><span><strong>{resource.name}</strong><small>{resource.type} · {fileSize(resource.size)}</small></span>
      {url && (!videoWatchKey || compact || resource.type === "application/pdf") && <div className="form-actions">{compact && (resource.type === "application/pdf" || resource.type.startsWith("image/") || resource.type.startsWith("video/")) &&
        <button className="btn btn-outline" aria-expanded={open} onClick={() => setOpen(!open)}><Eye size={16} /> {open ? "Masquer l’aperçu" : "Afficher l’aperçu"}</button>}
        {resource.type === "application/pdf" && open && <a className="btn btn-outline" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Ouvrir le PDF</a>}
        {!videoWatchKey && <a className="btn btn-outline" href={url} download={resource.name}><Download size={16} /> Télécharger</a>}</div>}</div>
    {resource.bucket === "course-materials" && url && <button className="btn btn-outline offline-resource-button" type="button" onClick={() => void prepareOffline()} disabled={!loadedFile || offlineBusy || offlineReady} aria-busy={offlineBusy}>{offlineBusy ? "Préparation…" : offlineReady ? "Disponible hors ligne" : "Préparer hors ligne"}</button>}
    {error ? <p className="field-error" role="alert">{error}</p> : url && !open ? null : url && resource.type.startsWith("image/")
      ? <Image className="document-image" src={url} alt={resource.name} width={1000} height={700} unoptimized />
      : url && resource.type.startsWith("video/") ? videoWatchKey
        ? <TrackedVideo src={url} type={resource.type} title={resource.name} watchKey={`${videoWatchKey}:${resource.id}`} chapters={resource.chapters} transcript={resource.transcript} onVerifiedChange={onVideoVerified} />
        : <video className="course-video" controls playsInline preload="metadata" aria-label={resource.name}>
          <source src={url} type={resource.type} />Votre navigateur ne peut pas lire cette vidéo. Téléchargez le fichier pour la consulter.
        </video>
      : url && resource.type === "application/pdf" ? <iframe className="document-frame" src={url} title={resource.name} />
      : <p className="muted">{url ? "Téléchargez ce document pour le consulter." : resource.fileKey ? "Chargement du document…" : "Aucun document joint."}</p>}
  </div>;
}
