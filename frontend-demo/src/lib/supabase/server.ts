import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import type { Database } from "./database";

export function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Le service serveur Supabase doit être configuré.");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function studentAuthEmail(matricule: string) {
  return `${encodeURIComponent(matricule.trim().toLowerCase())}@students.irgib.africa`;
}

export function logServerRouteError(route: string, error: unknown) {
  const candidate = error && typeof error === "object" ? error as { code?: unknown; message?: unknown; name?: unknown } : null;
  console.error(`[${route}] Supabase request failed`, {
    name: error instanceof Error ? error.name : typeof candidate?.name === "string" ? candidate.name : "UnknownError",
    code: typeof candidate?.code === "string" ? candidate.code : undefined,
    message: error instanceof Error ? error.message : typeof candidate?.message === "string" ? candidate.message : "Unknown server error",
  });
}

export async function allowActivation(request: Request) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Le service serveur Supabase doit être configuré.");
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const fingerprint = createHash("sha256").update(`${key}:${address}`).digest("hex");
  const { data, error } = await serviceClient().rpc("consume_activation_attempt", { p_fingerprint: fingerprint });
  if (error) throw error;
  return data === true;
}
