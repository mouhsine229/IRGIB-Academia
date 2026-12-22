"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createDemoData } from "./demo-data";
import { demoRepository } from "./demo-repository";
import { identities, type DemoData, type Role } from "./types";

export type ToastTone = "success" | "info" | "warning" | "error";
type Toast = { id: number; message: string; tone: ToastTone };
type DemoContextValue = {
  data: DemoData; role: Role; personId: string; ready: boolean; toasts: Toast[];
  chooseRole: (role: Role, personId?: string) => void;
  mutate: (change: (draft: DemoData) => void, message?: string) => void;
  notify: (message: string, tone?: ToastTone) => void;
  dismiss: (id: number) => void; reset: () => void;
};
const Context = createContext<DemoContextValue | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(createDemoData);
  const current = useRef(data);
  const [role, setRole] = useState<Role>("ADMIN");
  const [personId, setPersonId] = useState(identities.ADMIN);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = demoRepository.load();
        if (saved) {
          current.current = saved; setData(saved);
        }
        const savedRole = sessionStorage.getItem("irgib-demo-role");
        if (savedRole === "ADMIN" || savedRole === "TEACHER" || savedRole === "STUDENT") {
          setRole(savedRole);
          const savedPerson = sessionStorage.getItem("irgib-demo-person");
          setPersonId(current.current.people.find(p => p.id === savedPerson && p.role === savedRole)?.id ?? identities[savedRole]);
        }
      } catch {
        setToasts([{ id: ++counter.current, tone: "warning", message: "Les données locales sont indisponibles. La démonstration utilise les données initiales." }]);
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const dismiss = useCallback((id: number) => setToasts(old => old.filter(t => t.id !== id)), []);
  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++counter.current;
    setToasts(old => [...old.slice(-3), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), tone === "error" ? 8000 : 4500);
  }, [dismiss]);
  const chooseRole = useCallback((next: Role, selectedPerson?: string) => {
    const id = selectedPerson ?? identities[next];
    setRole(next); setPersonId(id);
    try { sessionStorage.setItem("irgib-demo-role", next); sessionStorage.setItem("irgib-demo-person", id); } catch { /* UI remains usable. */ }
  }, []);
  const mutate = useCallback((change: (draft: DemoData) => void, message?: string) => {
    const next = structuredClone(current.current);
    change(next);
    current.current = next; setData(next);
    try { demoRepository.save(next); } catch { notify("Le stockage local est indisponible. Les modifications restent dans cette page.", "warning"); return; }
    if (message) notify(message);
  }, [notify]);
  const reset = useCallback(() => {
    const next = createDemoData(); current.current = next; setData(next);
    setPersonId(identities[role]);
    try { demoRepository.clear(); sessionStorage.setItem("irgib-demo-person", identities[role]); } catch { /* No stored data to remove. */ }
    notify("Les données de démonstration ont été réinitialisées.");
  }, [notify, role]);
  return <Context.Provider value={{ data, role, personId, ready, toasts, chooseRole, mutate, notify, dismiss, reset }}>{children}</Context.Provider>;
}
export function useDemo() {
  const context = useContext(Context);
  if (!context) throw new Error("DemoProvider requis.");
  return context;
}
