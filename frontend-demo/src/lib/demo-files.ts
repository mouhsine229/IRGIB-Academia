import { getSupabaseClient } from "./supabase/client";
import type { Resource } from "./types";

export type PrivateBucket = NonNullable<Resource["bucket"]>;

export async function saveDemoFile(bucket: PrivateBucket, path: string, file: File) {
  const { error } = await getSupabaseClient().storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function loadDemoFile(key: string, bucket: PrivateBucket = "course-materials"): Promise<Blob | undefined> {
  const { data, error } = await getSupabaseClient().storage.from(bucket).createSignedUrl(key, 60);
  if (error || !data?.signedUrl) throw error ?? new Error("Fichier indisponible.");
  const response = await fetch(data.signedUrl);
  if (!response.ok) throw new Error("Téléchargement du fichier impossible.");
  return response.blob();
}
