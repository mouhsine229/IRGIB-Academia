"use client";

import { cloneElement, isValidElement, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Download, Search, X, Inbox, AlertCircle } from "lucide-react";
import { exportCsv } from "@/lib/demo-repository";

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <header className="page-header"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="header-actions">{action}</div>}</header>;
}
export function Badge({ children }: { children: string }) {
  const tone = ["Ouverte", "Publié", "Acceptée", "Soumis", "Actif", "Lecture terminée"].includes(children) ? "green"
    : ["Annulée", "Expiré", "Désactivé", "Correction demandée"].includes(children) ? "red"
    : ["Planifiée", "À examiner", "À commencer", "Brouillon"].includes(children) ? "amber" : "blue";
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{children}</span>;
}
export function EmptyState({ title = "Aucun résultat", description = "Modifiez les filtres pour afficher d’autres éléments." }: { title?: string; description?: string }) {
  return <div className="empty-state"><span className="empty-icon"><Inbox size={24} /></span><strong>{title}</strong><p>{description}</p></div>;
}
export function Progress({ value, label }: { value: number; label?: string }) {
  return <div className="progress-wrap">{label && <div className="progress-label"><span>{label}</span><strong>{Math.round(value)} %</strong></div>}<div className="progress-track" role="progressbar" aria-label={label ?? "Progression"} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div></div>;
}
export function Modal({ title, children, onClose, description }: { title: string; children: ReactNode; onClose: () => void; description?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} className="modal" aria-labelledby={titleId} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal-head"><div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div><button className="icon-btn" type="button" aria-label="Fermer" onClick={onClose}><X size={19} /></button></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}
export function Confirm({ title, description, onClose, onConfirm }: { title: string; description: string; onClose: () => void; onConfirm: () => void }) {
  return <Modal title={title} description={description} onClose={onClose}><div className="modal-actions"><button className="btn btn-outline" onClick={onClose}>Retour</button><button className="btn btn-primary" onClick={() => { onConfirm(); onClose(); }}>Confirmer</button></div></Modal>;
}
export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  const id = useId();
  const control = isValidElement<{ "aria-labelledby"?: string; "aria-describedby"?: string }>(children) && typeof children.type === "string" && ["input", "select", "textarea"].includes(children.type)
    ? cloneElement(children, { "aria-labelledby": id, "aria-describedby": error ? id + "-error" : undefined }) : children;
  return <label className="field"><span id={id}>{label}</span>{control}{error && <small id={id + "-error"} className="field-error">{error}</small>}</label>;
}
export type Column<T> = { label: string; value: (row: T) => string; render?: (row: T) => ReactNode };
export function DataTable<T>({ rows, columns, filters = [], actions, filename = "export.csv" }: {
  rows: T[]; columns: Column<T>[]; filters?: { label: string; value: (row: T) => string }[];
  actions?: (row: T) => ReactNode; filename?: string;
}) {
  const [search, setSearch] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(0);
  const [ascending, setAscending] = useState(true);
  const [page, setPage] = useState(1);
  const size = 8;
  const normalize = (s: string) => s.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const filtered = rows.filter(row => columns.some(c => normalize(c.value(row)).includes(normalize(search)))
    && filters.every(f => !values[f.label] || f.value(row) === values[f.label]))
    .sort((a, b) => columns[sort].value(a).localeCompare(columns[sort].value(b), "fr", { numeric: true }) * (ascending ? 1 : -1));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const safePage = Math.min(page, pages);
  const reset = () => { setSearch(""); setValues({}); setPage(1); };
  return <section className="panel table-panel">
    <div className="table-tools">
      <label className="search-box"><Search size={17} /><input aria-label="Rechercher" placeholder="Rechercher…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>
      {filters.map(f => <label className="select-wrap" key={f.label}><span className="sr-only">{f.label}</span><select value={values[f.label] ?? ""} onChange={e => { setValues({ ...values, [f.label]: e.target.value }); setPage(1); }}><option value="">{f.label} · Tous</option>{[...new Set(rows.map(f.value))].filter(Boolean).sort().map(v => <option key={v}>{v}</option>)}</select><ChevronDown size={14} /></label>)}
      <button className="btn btn-outline export-btn" onClick={() => exportCsv(columns.map(c => c.label), filtered.map(r => columns.map(c => c.value(r))), filename)}><Download size={16} /> Exporter</button>
    </div>
    {filtered.length ? <div className="table-scroll"><table><thead><tr>{columns.map((c, i) => <th key={c.label}><button className="sort-btn" onClick={() => { setAscending(sort === i ? !ascending : true); setSort(i); }}>{c.label}{sort === i && <span>{ascending ? " ↑" : " ↓"}</span>}</button></th>)}{actions && <th>Actions</th>}</tr></thead><tbody>
      {filtered.slice((safePage - 1) * size, safePage * size).map((row, i) => <tr key={i}>{columns.map(c => <td key={c.label}>{c.render ? c.render(row) : c.value(row)}</td>)}{actions && <td>{actions(row)}</td>}</tr>)}
    </tbody></table></div> : <><EmptyState /><div className="empty-action"><button className="btn btn-outline" onClick={reset}>Réinitialiser les filtres</button></div></>}
    <div className="pagination"><span>{filtered.length} résultat{filtered.length > 1 ? "s" : ""}</span><div><button className="icon-btn" aria-label="Page précédente" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}><ChevronLeft size={17} /></button><span>Page {safePage} sur {pages}</span><button className="icon-btn" aria-label="Page suivante" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)}><ChevronRight size={17} /></button></div></div>
  </section>;
}
export function Alert({ children }: { children: ReactNode }) { return <div className="alert" role="status"><AlertCircle size={18} />{children}</div>; }
