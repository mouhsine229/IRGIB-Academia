import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { allowActivation, logServerRouteError, serviceClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { teacherId?: unknown; password?: unknown };
    const teacherId = typeof body.teacherId === "string" ? body.teacherId.trim().toUpperCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^ENS-[A-F0-9]{16}$/.test(teacherId) || password.length < 1 || password.length > 128) {
      return NextResponse.json({ error: "Identifiant ou mot de passe incorrect." }, { status: 401 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return NextResponse.json({ error: "Configuration de connexion incomplète." }, { status: 503 });
    if (!await allowActivation(request)) return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quinze minutes." }, { status: 429 });

    const { data, error } = await serviceClient().from("profiles").select("email,active,role,teacher_activated_at")
      .eq("matricule", teacherId).eq("role", "teacher").maybeSingle();
    if (error) throw error;
    const profile = data as Record<string, unknown> | null;
    if (!profile || profile.role !== "teacher" || profile.active !== true || !profile.teacher_activated_at || typeof profile.email !== "string") {
      return NextResponse.json({ error: "Identifiant ou mot de passe incorrect." }, { status: 401 });
    }
    const publicClient = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signedIn, error: signInError } = await publicClient.auth.signInWithPassword({ email: profile.email, password });
    if (signInError || !signedIn.session) return NextResponse.json({ error: "Identifiant ou mot de passe incorrect." }, { status: 401 });
    return NextResponse.json({ accessToken: signedIn.session.access_token, refreshToken: signedIn.session.refresh_token });
  } catch (error) {
    logServerRouteError("sign-in-teacher", error);
    return NextResponse.json({ error: "Connexion temporairement indisponible." }, { status: 503 });
  }
}
