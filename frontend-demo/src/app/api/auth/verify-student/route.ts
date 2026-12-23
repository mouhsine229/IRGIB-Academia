import { NextResponse } from "next/server";
import { allowActivation, logServerRouteError, serviceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { matricule?: unknown };
    const matricule = typeof body.matricule === "string" ? body.matricule.trim() : "";
    if (matricule.length < 3 || matricule.length > 64) return NextResponse.json({ error: "Matricule non reconnu. Vérifiez-le ou rapprochez-vous de l’administration." }, { status: 400 });
    if (!await allowActivation(request)) return NextResponse.json({ error: "Trop de tentatives. Réessayez dans quinze minutes." }, { status: 429 });
    const { data, error } = await serviceClient().from("student_registry").select("first_name,last_name,active,claimed_by").eq("matricule", matricule).maybeSingle();
    if (error) throw error;
    const row = data as Record<string, unknown> | null;
    if (!row || row.active !== true || row.claimed_by) return NextResponse.json({ error: "Matricule non reconnu. Vérifiez-le ou rapprochez-vous de l’administration." }, { status: 404 });
    return NextResponse.json({ firstName: String(row.first_name ?? ""), lastName: String(row.last_name ?? "") });
  } catch (error) {
    logServerRouteError("verify-student", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Vérification temporairement indisponible." }, { status: 503 });
  }
}
