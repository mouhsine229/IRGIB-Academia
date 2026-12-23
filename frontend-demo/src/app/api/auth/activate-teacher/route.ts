import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { allowActivation, logServerRouteError, serviceClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let userId: string | null = null;
  let claimAt: string | null = null;
  try {
    const body = await request.json() as { teacherId?: unknown; password?: unknown };
    const teacherId = typeof body.teacherId === "string" ? body.teacherId.trim().toUpperCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^ENS-[A-F0-9]{16}$/.test(teacherId) || password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: "Identifiant ou mot de passe invalide." }, { status: 400 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return NextResponse.json({ error: "Configuration de connexion incomplète." }, { status: 503 });
    if (!await allowActivation(request)) return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quinze minutes." }, { status: 429 });

    const admin = serviceClient();
    const { data, error } = await admin.rpc("claim_teacher_activation", { p_matricule: teacherId });
    if (error) throw error;
    const claim = data?.[0];
    if (!claim?.teacher_user_id || !claim.teacher_email || !claim.claim_at) {
      return NextResponse.json({ error: "Identifiant invalide, désactivé ou déjà activé. Contactez l’administration." }, { status: 404 });
    }
    userId = claim.teacher_user_id;
    claimAt = claim.claim_at;
    const { error: passwordError } = await admin.auth.admin.updateUserById(userId, { password });
    if (passwordError) throw passwordError;

    const publicClient = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signedIn, error: signInError } = await publicClient.auth.signInWithPassword({ email: claim.teacher_email, password });
    if (signInError || !signedIn.session) throw signInError ?? new Error("Session de connexion indisponible.");
    return NextResponse.json({ accessToken: signedIn.session.access_token, refreshToken: signedIn.session.refresh_token });
  } catch (error) {
    if (userId && claimAt) {
      try { await serviceClient().rpc("release_teacher_activation", { p_user_id: userId, p_claim_at: claimAt }); }
      catch (releaseError) { logServerRouteError("release-teacher-activation", releaseError); }
    }
    logServerRouteError("activate-teacher", error);
    return NextResponse.json({ error: "Activation indisponible. Vérifiez l’identifiant ou contactez l’administration." }, { status: 503 });
  }
}
