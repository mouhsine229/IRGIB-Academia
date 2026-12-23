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
  const { data, error } = await getSupabaseClient().from("profiles").select("id,role,matricule,first_name,last_name,class_id,active,photo_path").eq("id", userId).single();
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

export type AuthState = { session: Session | null; user: User | null; profile: InstitutionProfile | null };
