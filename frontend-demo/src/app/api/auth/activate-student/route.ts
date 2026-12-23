import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { allowActivation, logServerRouteError, serviceClient, studentAuthEmail } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { matricule?: unknown; password?: unknown };
    const matricule = typeof body.matricule === "string" ? body.matricule.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (matricule.length < 3 || matricule.length > 64 || password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: "Matricule ou mot de passe invalide." }, { status: 400 });
    }
    if (!await allowActivation(request)) return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quinze minutes." }, { status: 429 });
    const admin = serviceClient();
    const { data, error: lookupError } = await admin.from("student_registry").select("matricule,active,claimed_by").eq("matricule", matricule).maybeSingle();
    if (lookupError) throw lookupError;
    const registry = data as Record<string, unknown> | null;
    if (!registry || registry.active !== true || registry.claimed_by) return NextResponse.json({ error: "Matricule non reconnu. Vérifiez-le ou rapprochez-vous de l’administration." }, { status: 404 });
    const email = studentAuthEmail(String(registry.matricule));
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, app_metadata: { role: "student" }, user_metadata: { matricule: String(registry.matricule) },
    });
    if (createError || !created.user) return NextResponse.json({ error: "Ce matricule est déjà activé ou ne peut pas être utilisé. Contactez l’administration." }, { status: 409 });
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: "Configuration de connexion incomplète." }, { status: 503 });
    }
    const publicClient = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signedIn, error: signInError } = await publicClient.auth.signInWithPassword({ email, password });
    if (signInError || !signedIn.session) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw signInError ?? new Error("Session de connexion indisponible.");
    }
    return NextResponse.json({ accessToken: signedIn.session.access_token, refreshToken: signedIn.session.refresh_token });
  } catch (error) {
    logServerRouteError("activate-student", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Activation temporairement indisponible." }, { status: 503 });
  }
}
