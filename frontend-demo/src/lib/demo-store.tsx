"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { loadInstitutionData, persistDataChanges } from "./supabase/data";
import type { DemoData, Role } from "./types";
import { clearOfflineFiles } from "./offline-files";
import { getInstitutionProfile, getSupabaseClient, signInInstitution, signInTeacherById, type InstitutionProfile } from "./supabase/client";

export type ToastTone = "success" | "info" | "warning" | "error";
type Toast = { id: number; message: string; tone: ToastTone };
type MutationOptions = { optimistic?: boolean };
type DemoContextValue = {
  data: DemoData; role: Role; personId: string; ready: boolean; authenticated: boolean; profile: InstitutionProfile | null; toasts: Toast[];
  signIn: (identifier: string, password: string, audience?: Role) => Promise<Role>;
  signOut: () => Promise<void>;
  mutate: (change: (draft: DemoData) => void, message?: string, options?: MutationOptions) => Promise<boolean>;
  notify: (message: string, tone?: ToastTone) => void;
  dismiss: (id: number) => void;
};
const Context = createContext<DemoContextValue | null>(null);
const emptyData: DemoData = { people: [], classes: [], courses: [], assignments: [], sessions: [], enrollments: [], notices: [], preferences: {} };
const profileToPerson = (item: InstitutionProfile) => ({
  id: item.id, first: item.first_name, last: item.last_name,
  role: item.role.toUpperCase() as Role, classId: item.class_id ?? undefined,
  active: item.active, code: item.matricule ?? item.id, registered: true,
  email: item.email ?? undefined, subject: item.subject ?? undefined,
  photo: item.photo_path ? { id: item.photo_path, name: "Photo de profil", type: "image", size: 0, fileKey: item.photo_path } : undefined,
});
export function DemoProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(emptyData);
  const current = useRef(data);
  const [role, setRole] = useState<Role>("ADMIN");
  const [personId, setPersonId] = useState("");
  const [profile, setProfile] = useState<InstitutionProfile | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const signingIn = useRef(false);
  const sessionVersion = useRef(0);
  const subscribeRealtime = useRef<(userId: string) => void>(() => {});
  const persistenceBusy = useRef(false);
  const remoteRefreshPending = useRef(false);
  const scheduleRemoteRefresh = useRef<() => void>(() => {});
  useEffect(() => {
    let alive = true;
    let realtime: RealtimeChannel | null = null;
    let subscribedUser = "";
    let remoteRefreshTimer: number | undefined;
    const refreshFromRemote = async () => {
      if (persistenceBusy.current) { remoteRefreshPending.current = true; return; }
      try {
        const nextData = await loadInstitutionData();
        if (!alive) return;
        if (persistenceBusy.current) { remoteRefreshPending.current = true; return; }
        current.current = nextData;
        setData(nextData);
      } catch (error) {
        if (alive) setToasts(old => [...old.slice(-3), { id: ++counter.current, tone: "error", message: error instanceof Error ? error.message : "Actualisation des données impossible." }]);
      }
    };
    const queueRemoteRefresh = () => {
      if (persistenceBusy.current) { remoteRefreshPending.current = true; return; }
      if (remoteRefreshTimer) window.clearTimeout(remoteRefreshTimer);
      remoteRefreshTimer = window.setTimeout(() => { void refreshFromRemote(); }, 500);
    };
    scheduleRemoteRefresh.current = queueRemoteRefresh;
    const watchInstitutionData = (client: ReturnType<typeof getSupabaseClient>, userId: string) => {
      if (subscribedUser === userId) return;
      if (realtime) void client.removeChannel(realtime);
      subscribedUser = userId;
      const tables = ["profiles", "student_registry", "academic_programs", "academic_classes", "courses", "course_classes", "course_sections", "course_resources", "questions", "question_keys", "course_sessions", "session_classes", "enrollments", "attempts", "attempt_answers", "reading_responses", "assignments", "assignment_submissions", "notifications"];
      let channel = client.channel(`irgib-data-${userId}`);
      for (const table of tables) channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, queueRemoteRefresh);
      realtime = channel.subscribe();
    };
    subscribeRealtime.current = userId => watchInstitutionData(getSupabaseClient(), userId);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible" && subscribedUser) queueRemoteRefresh();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    const syncSession = async (userId: string | null) => {
      const version = ++sessionVersion.current;
      if (!userId) {
        if (realtime) { void getSupabaseClient().removeChannel(realtime); realtime = null; subscribedUser = ""; }
        if (alive) { setAuthenticated(false); setProfile(null); current.current = emptyData; setData(emptyData); setPersonId(""); }
        return;
      }
      let institutionProfile: InstitutionProfile;
      try {
        institutionProfile = await getInstitutionProfile(userId);
      } catch {
        if (!alive || version !== sessionVersion.current) return;
        setAuthenticated(false); setProfile(null); current.current = emptyData; setData(emptyData); setPersonId("");
        await getSupabaseClient().auth.signOut();
        return;
      }
      if (!alive || version !== sessionVersion.current) return;
      const nextRole = institutionProfile.role.toUpperCase() as Role;
      let nextData: DemoData;
      try {
        nextData = await loadInstitutionData();
      } catch (error) {
        if (!alive || version !== sessionVersion.current) return;
        nextData = structuredClone(emptyData);
        setToasts(old => [...old.slice(-3), { id: ++counter.current, tone: "error", message: error instanceof Error ? `Session ouverte, données indisponibles : ${error.message}` : "Session ouverte, mais les données ne sont pas disponibles." }]);
      }
      if (!alive || version !== sessionVersion.current) return;
      nextData.people = nextData.people.filter(person => person.id !== institutionProfile.id);
      nextData.people.unshift(profileToPerson(institutionProfile));
      current.current = nextData; setData(nextData);
      setProfile(institutionProfile); setRole(nextRole); setPersonId(institutionProfile.id);
      setAuthenticated(true);
      watchInstitutionData(getSupabaseClient(), userId);
    };
    const start = async () => {
      try {
        const client = getSupabaseClient();
        const { data: { subscription } } = client.auth.onAuthStateChange((_event, sessionNow) => {
          if (signingIn.current) return;
          const userId = sessionNow?.user.id ?? null;
          queueMicrotask(() => { if (alive) void syncSession(userId); });
        });
        // Do not apply the initial session snapshot if a sign-in started while
        // getSession() was pending. That snapshot can be stale (null) and would
        // otherwise clear the freshly authenticated dashboard after sign-in.
        const initialSessionVersion = sessionVersion.current;
        const { data: { session } } = await client.auth.getSession();
        if (alive && initialSessionVersion === sessionVersion.current) {
          await syncSession(session?.user.id ?? null);
        }
        if (alive) setReady(true);
        return () => subscription.unsubscribe();
      } catch {
        if (alive) {
          setAuthenticated(false); setProfile(null); setReady(true);
          // A missing or unavailable Supabase client should not cover public
          // login and activation screens on first render. Those forms surface
          // actionable errors when the user actually submits a request.
        }
      }
    };
    let unsubscribe = () => {};
    void start().then(cleanup => { if (cleanup) unsubscribe = cleanup; else unsubscribe(); });
    return () => { alive = false; subscribeRealtime.current = () => {}; scheduleRemoteRefresh.current = () => {}; unsubscribe(); window.removeEventListener("focus", refreshWhenVisible); document.removeEventListener("visibilitychange", refreshWhenVisible); if (remoteRefreshTimer) window.clearTimeout(remoteRefreshTimer); if (realtime) void getSupabaseClient().removeChannel(realtime); };
  }, []);
  const dismiss = useCallback((id: number) => setToasts(old => old.filter(t => t.id !== id)), []);
  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++counter.current;
    setToasts(old => [...old.slice(-3), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), tone === "error" ? 8000 : 4500);
  }, [dismiss]);
  const signIn = useCallback(async (identifier: string, password: string, audience?: Role) => {
    // Invalidate any in-flight initial getSession() read before exchanging
    // credentials, so its stale result cannot overwrite this sign-in.
    sessionVersion.current += 1;
    signingIn.current = true;
    try {
      const result = audience === "TEACHER" && !identifier.includes("@")
        ? await signInTeacherById(identifier, password)
        : await signInInstitution(identifier, password);
      const institutionProfile = result.profile;
      const nextRole = institutionProfile.role.toUpperCase() as Role;
      let nextData: DemoData;
      try {
        nextData = await loadInstitutionData();
      } catch (error) {
        nextData = structuredClone(emptyData);
        setToasts(old => [...old.slice(-3), { id: ++counter.current, tone: "error", message: error instanceof Error ? `Session ouverte, données indisponibles : ${error.message}` : "Session ouverte, mais les données ne sont pas disponibles." }]);
      }
      nextData.people = nextData.people.filter(person => person.id !== institutionProfile.id);
      nextData.people.unshift(profileToPerson(institutionProfile));
      current.current = nextData; setData(nextData);
      setProfile(institutionProfile); setRole(nextRole); setPersonId(institutionProfile.id);
      setAuthenticated(true);
      subscribeRealtime.current(institutionProfile.id);
      return nextRole;
    } finally {
      signingIn.current = false;
    }
  }, []);
  const signOut = useCallback(async () => {
    await clearOfflineFiles(personId).catch(() => {});
    await getSupabaseClient().auth.signOut();
    setAuthenticated(false); setProfile(null); setRole("ADMIN"); setPersonId(""); current.current = emptyData; setData(emptyData);
  }, [personId]);
  const mutate = useCallback(async (change: (draft: DemoData) => void, message?: string, options?: MutationOptions) => {
    if (!authenticated || !profile) {
      notify("Connectez-vous pour enregistrer cette modification.", "error");
      return false;
    }
    const before = current.current;
    const next = structuredClone(current.current);
    change(next);
    persistenceBusy.current = true;
    remoteRefreshPending.current = false;
    try {
      await persistDataChanges(before, next, profile);
      if (options?.optimistic) {
        // Course/session IDs are generated client-side and persisted unchanged.
        // Show the confirmed write immediately, then reconcile Realtime changes
        // in the background instead of blocking the publish dialog on 19 reads.
        current.current = next; setData(next);
        remoteRefreshPending.current = true;
      } else {
        remoteRefreshPending.current = false;
        const persisted = await loadInstitutionData();
        current.current = persisted; setData(persisted);
      }
      if (message) notify(message);
      return true;
    } catch (error) {
      const detail = error instanceof Error
        ? error.message
        : error && typeof error === "object" && "message" in error && typeof error.message === "string"
          ? error.message
          : "La modification n’a pas pu être enregistrée.";
      notify(detail, "error");
      return false;
    } finally {
      persistenceBusy.current = false;
      if (remoteRefreshPending.current) {
        remoteRefreshPending.current = false;
        scheduleRemoteRefresh.current();
      }
    }
  }, [authenticated, profile, notify]);
  return <Context.Provider value={{ data, role, personId, ready, authenticated, profile, toasts, signIn, signOut, mutate, notify, dismiss }}>{children}</Context.Provider>;
}
export function useDemo() {
  const context = useContext(Context);
  if (!context) throw new Error("DemoProvider requis.");
  return context;
}
