import type { DemoData, Role } from "./types";
import { upgradePrograms } from "./programs";
const storageKey = "irgib-academia-frontend-v1";
export interface FrontendRepository {
  load(): DemoData | null;
  save(data: DemoData): void;
  clear(): void;
}
export const demoRepository: FrontendRepository = {
  load() {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as DemoData;
    return Array.isArray(parsed.courses) && Array.isArray(parsed.people) && Array.isArray(parsed.enrollments) ? upgradePrograms(parsed) : null;
  },
  save(data) { localStorage.setItem(storageKey, JSON.stringify(data)); },
  clear() { localStorage.removeItem(storageKey); },
};
export const uid = (prefix: string) => `${prefix}-${globalThis.crypto.randomUUID()}`;
export const fullName = (p?: { first: string; last: string }) => p ? `${p.first} ${p.last}` : "Non attribué";
export const formatDate = (value: string) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(d);
};
export const formatNumber = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
export const personName = (data: DemoData, id: string) => fullName(data.people.find(p => p.id === id));
export const courseName = (data: DemoData, id: string) => data.courses.find(c => c.id === id)?.title ?? "Cours indisponible";
export const classNames = (data: DemoData, ids: string[]) => ids.map(id => data.classes.find(c => c.id === id)?.name ?? "Classe inconnue").join(", ");
export function visibleSessions(data: DemoData, role: Role, personId: string) {
  if (role === "ADMIN") return data.sessions;
  if (role === "TEACHER") return data.sessions.filter(s => s.teacherId === personId);
  const ids = new Set(data.enrollments.filter(e => e.studentId === personId).map(e => e.sessionId));
  return data.sessions.filter(s => ids.has(s.id));
}
export function addNotice(data: DemoData, personId: string, title: string, body: string, href: string, category: "Affectations" | "Sessions" | "Évaluations") {
  data.notices.unshift({ id: uid("notice"), personId, title, body, href, category, read: false, date: new Date().toISOString() });
}
export function publishSession(data: DemoData, session: DemoData["sessions"][number]) {
  data.sessions.unshift(session);
  data.courses.find(c => c.id === session.courseId)!.status = "Publié";
  const students = data.people.filter(p => p.role === "STUDENT" && p.active && session.classIds.includes(p.classId ?? ""));
  students.forEach(p => {
    data.enrollments.push({ id: uid("enrollment"), sessionId: session.id, studentId: p.id, status: "À commencer", section: 0, checks: {}, answers: {} });
    addNotice(data, p.id, "Nouvelle session", courseName(data, session.courseId), `/etudiant/session/${session.id}`, "Sessions");
  });
  addNotice(data, session.teacherId, "Session publiée", courseName(data, session.courseId), `/enseignant/sessions/${session.id}`, "Sessions");
}
export function enrollExistingCourses(data: DemoData, studentId: string) {
  const student = data.people.find(p => p.id === studentId && p.role === "STUDENT");
  if (!student?.classId) return;
  for (const session of data.sessions) {
    if (!session.classIds.includes(student.classId) || ["Annulée", "Archivée", "Brouillon"].includes(session.status)) continue;
    if (data.enrollments.some(e => e.studentId === studentId && e.sessionId === session.id)) continue;
    data.enrollments.push({ id: uid("enrollment"), sessionId: session.id, studentId, status: "À commencer", section: 0, checks: {}, answers: {} });
    addNotice(data, studentId, "Cours disponible", courseName(data, session.courseId), `/etudiant/session/${session.id}`, "Sessions");
  }
}
export function exportCsv(headers: string[], rows: string[][], name: string) {
  const cell = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  const blob = new Blob(["\uFEFF" + [headers, ...rows].map(row => row.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
