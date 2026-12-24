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
    const { data: existingProfile, error: existingProfileError } = await admin
      .from("profiles")
      .select("role,matricule,active")
      .eq("email", email)
      .maybeSingle();
    if (existingProfileError) throw existingProfileError;
    if (existingProfile) {
      if (existingProfile.role === "teacher" && existingProfile.matricule && existingProfile.active) {
        return NextResponse.json({ teacherId: existingProfile.matricule, existing: true }, { status: 200 });
      }
      return NextResponse.json({
        error: existingProfile.role === "teacher"
          ? "Un compte enseignant existe déjà avec cette adresse, mais il est désactivé. Réactivez-le dans la liste des enseignants."
          : "Cette adresse e-mail est déjà associée à un autre compte institutionnel.",
      }, { status: 409 });
    }
    const matricule = `ENS-${randomBytes(8).toString("hex").toUpperCase()}`;
    const temporaryPassword = randomBytes(32).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email, password: temporaryPassword, email_confirm: true, app_metadata: { role: "teacher" },
      user_metadata: { matricule, first_name: firstName, last_name: lastName, subject },
    });
    if (error) {
      logServerRouteError("create-teacher-auth", error);
      if (error.code === "email_exists" || error.code === "23505") {
        return NextResponse.json({ error: "Cette adresse e-mail est déjà utilisée par un compte. Vérifiez l’adresse saisie ou ouvrez le profil enseignant existant." }, { status: 409 });
      }
      return NextResponse.json({ error: "Supabase n’a pas pu créer le compte enseignant. Vérifiez la configuration serveur puis réessayez." }, { status: 502 });
    }
    if (!data.user) return NextResponse.json({ error: "Supabase n’a pas renvoyé le compte enseignant créé. Réessayez." }, { status: 502 });
    const profileLookup = await admin.from("profiles")
      .select("role,active,matricule")
      .eq("id", data.user.id)
      .maybeSingle();
    let teacherProfile = profileLookup.data;
    let profileError: unknown = profileLookup.error;
    if (!profileError && (!teacherProfile || teacherProfile.role !== "teacher")) {
      const { error: metadataError } = await admin.auth.admin.updateUserById(data.user.id, {
        app_metadata: { ...data.user.app_metadata, role: "teacher" },
      });
      if (metadataError) profileError = metadataError;
      else {
        const verified = await admin.from("profiles").select("role,active,matricule")
          .eq("id", data.user.id).maybeSingle();
        teacherProfile = verified.data;
        profileError = verified.error;
      }
    }
    if (profileError || !teacherProfile || teacherProfile.role !== "teacher" || teacherProfile.matricule !== matricule) {
      if (profileError) logServerRouteError("create-teacher-profile", profileError);
      const { error: cleanupError } = await admin.auth.admin.deleteUser(data.user.id);
      if (cleanupError) logServerRouteError("create-teacher-cleanup", cleanupError);
      return NextResponse.json({ error: "Supabase a créé le compte de connexion, mais le profil enseignant manque. Vérifiez que le SQL supabase/08_teacher_profile_provisioning.sql a bien été exécuté, puis réessayez." }, { status: 503 });
    }
    return NextResponse.json({ userId: data.user.id, teacherId: matricule }, { status: 201 });
  } catch (error) {
    logServerRouteError("create-teacher", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Création du compte indisponible." }, { status: 503 });
  }
}
