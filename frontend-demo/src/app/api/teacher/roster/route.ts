import { NextResponse } from "next/server";
import { logServerRouteError, serviceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ProfileRow = {
  id: string;
  role: string;
  matricule: string | null;
  first_name: string | null;
  last_name: string | null;
  class_id: string | null;
};
type RegistryRow = {
  matricule: string;
  first_name: string | null;
  last_name: string | null;
  class_id: string | null;
  claimed_by: string | null;
};

async function inBatches<T>(ids: string[], query: (batch: string[]) => Promise<{ data: unknown; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let index = 0; index < ids.length; index += 100) {
    const { data, error } = await query(ids.slice(index, index + 100));
    if (error) throw new Error(error.message);
    if (Array.isArray(data)) rows.push(...data as T[]);
  }
  return rows;
}

export async function GET(request: Request) {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Connexion requise." }, { status: 401, headers: { "Cache-Control": "no-store" } });

    const admin = serviceClient();
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: "Session invalide." }, { status: 401, headers: { "Cache-Control": "no-store" } });

    const { data: teacher, error: teacherError } = await admin.from("profiles")
      .select("role,active").eq("id", auth.user.id).maybeSingle();
    if (teacherError) throw teacherError;
    if (!teacher || teacher.role !== "teacher" || teacher.active !== true) {
      return NextResponse.json({ error: "Accès réservé aux enseignants actifs." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }

    // Service role is used only after verifying the caller, and only to resolve
    // students attached to sessions owned by this teacher. No other student
    // profile fields or institution-wide directory is returned.
    const { data: sessions, error: sessionsError } = await admin.from("course_sessions")
      .select("id").eq("teacher_id", auth.user.id);
    if (sessionsError) throw sessionsError;
    const sessionIds = [...new Set((sessions ?? []).map(row => row.id).filter((id): id is string => typeof id === "string"))];
    if (!sessionIds.length) return NextResponse.json({ students: [] }, { headers: { "Cache-Control": "no-store" } });

    const enrollmentRows = await inBatches<{ student_id: string | null }>(sessionIds, async batch =>
      await admin.from("enrollments").select("student_id").in("session_id", batch));
    const studentIds = [...new Set(enrollmentRows.map(row => row.student_id).filter((id): id is string => Boolean(id)))];
    if (!studentIds.length) return NextResponse.json({ students: [] }, { headers: { "Cache-Control": "no-store" } });

    const [profiles, claimedRegistry, matriculeRegistry] = await Promise.all([
      inBatches<ProfileRow>(studentIds, async batch => await admin.from("profiles")
        .select("id,role,matricule,first_name,last_name,class_id").in("id", batch)),
      inBatches<RegistryRow>(studentIds, async batch => await admin.from("student_registry")
        .select("matricule,first_name,last_name,class_id,claimed_by").in("claimed_by", batch)),
      inBatches<RegistryRow>(studentIds, async batch => await admin.from("student_registry")
        .select("matricule,first_name,last_name,class_id,claimed_by").in("matricule", batch)),
    ]);
    const profilesById = new Map(profiles.filter(row => row.role === "student").map(row => [row.id, row]));
    const registryByClaim = new Map(claimedRegistry.filter(row => row.claimed_by).map(row => [row.claimed_by!, row]));
    const registryByCode = new Map(matriculeRegistry.map(row => [row.matricule.toLowerCase(), row]));
    const students = studentIds.flatMap(id => {
      const profile = profilesById.get(id);
      const registry = registryByClaim.get(id) ?? registryByCode.get(id.toLowerCase()) ??
        (profile?.matricule ? registryByCode.get(profile.matricule.toLowerCase()) : undefined);
      if (!profile && !registry) return [];
      return [{
        id,
        first_name: profile?.first_name || registry?.first_name || "",
        last_name: profile?.last_name || registry?.last_name || "",
        matricule: profile?.matricule || registry?.matricule || id,
        class_id: profile?.class_id || registry?.class_id || null,
      }];
    });
    return NextResponse.json({ students }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerRouteError("teacher-roster", error);
    return NextResponse.json({ error: "La liste des étudiants de vos cours est indisponible." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
