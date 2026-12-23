import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { logServerRouteError, serviceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
    const admin = serviceClient();
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: "Session invalide." }, { status: 401 });
    const { data: caller, error: callerError } = await admin.from("profiles").select("role,active").eq("id", auth.user.id).single();
    if (callerError || caller.role !== "admin" || caller.active !== true) return NextResponse.json({ error: "Action réservée à l’administration." }, { status: 403 });
    const body = await request.json() as { email?: unknown; firstName?: unknown; lastName?: unknown; subject?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    if (!email.includes("@") || email.length > 254 || !firstName || !lastName || !subject) {
      return NextResponse.json({ error: "Renseignez le nom, le prénom, l’adresse e-mail et la matière." }, { status: 400 });
    }
    const matricule = `ENS-${randomBytes(8).toString("hex").toUpperCase()}`;
    const temporaryPassword = randomBytes(32).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email, password: temporaryPassword, email_confirm: true, app_metadata: { role: "teacher" },
      user_metadata: { matricule, first_name: firstName, last_name: lastName, subject },
    });
    if (error || !data.user) return NextResponse.json({ error: "Cette adresse ou ce matricule existe déjà, ou le compte n’a pas pu être créé." }, { status: 409 });
    return NextResponse.json({ userId: data.user.id, teacherId: matricule }, { status: 201 });
  } catch (error) {
    logServerRouteError("create-teacher", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Création du compte indisponible." }, { status: 503 });
  }
}
