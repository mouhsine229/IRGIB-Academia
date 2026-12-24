"use client";

import { createClient, type Session, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "./database";

let browserClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("La connexion Supabase n’est pas configurée pour ce déploiement.");
  if (!browserClient) browserClient = createClient<Database>(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return browserClient;
}

export type InstitutionProfile = {
  id: string;
  role: "admin" | "teacher" | "student";
  matricule: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  subject: string | null;
  class_id: string | null;
  active: boolean;
  photo_path: string | null;
};

export function toAuthEmail(identifier: string, user?: User | null) {
  const value = identifier.trim();
  if (value.includes("@")) return value.toLowerCase();
  const matricule = value.normalize("NFKC").trim().toLowerCase();
  if (!matricule) throw new Error("Saisissez votre adresse institutionnelle ou votre matricule.");
  return `${encodeURIComponent(matricule)}@students.irgib.africa`;
}

export async function getInstitutionProfile(userId: string): Promise<InstitutionProfile> {
  const { data, error } = await getSupabaseClient().from("profiles").select("id,role,matricule,first_name,last_name,email,subject,class_id,active,photo_path").eq("id", userId).single();
  if (error || !data) throw new Error("Votre compte n’a pas de profil institutionnel actif. Contactez l’administration.");
  if (!data.active) throw new Error("Ce compte est désactivé. Contactez l’administration.");
  return data as InstitutionProfile;
}

export async function signInInstitution(identifier: string, password: string) {
  const client = getSupabaseClient();
  const email = toAuthEmail(identifier);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error("Identifiant ou mot de passe incorrect.");
  try {
    const profile = await getInstitutionProfile(data.user.id);
    return { session: data.session, user: data.user, profile };
  } catch (profileError) {
    await client.auth.signOut();
    throw profileError;
  }
}

export async function signInTeacherById(teacherId: string, password: string) {
  const response = await fetch("/api/auth/sign-in-teacher", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ teacherId: teacherId.trim(), password }),
  });
  const result = await response.json() as { accessToken?: string; refreshToken?: string; error?: string };
  if (!response.ok || !result.accessToken || !result.refreshToken) throw new Error(result.error ?? "Identifiant ou mot de passe incorrect.");
  const client = getSupabaseClient();
  const { data, error } = await client.auth.setSession({ access_token: result.accessToken, refresh_token: result.refreshToken });
  if (error || !data.user) throw error ?? new Error("Session de connexion indisponible.");
  try {
    const profile = await getInstitutionProfile(data.user.id);
    if (profile.role !== "teacher") throw new Error("Ce compte n’est pas un compte enseignant.");
    return { session: data.session, user: data.user, profile };
  } catch (profileError) {
    await client.auth.signOut();
    throw profileError;
  }
}

export type AuthState = { session: Session | null; user: User | null; profile: InstitutionProfile | null };
