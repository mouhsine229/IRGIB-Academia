import { Suspense } from "react";
import type { Metadata } from "next";
import { AcademiaApp } from "@/components/academia-app";
type PageProps = { params: Promise<{ path?: string[] }> };
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { path = [] } = await params;
  const first = path[0];
  const manifest = first === "admin" ? "/manifest-admin.webmanifest"
    : first === "enseignant" ? "/manifest-enseignant.webmanifest"
      : "/manifest-etudiant.webmanifest";
  return { manifest };
}
export default function Page() {
  return <Suspense fallback={<div className="boot">Chargement d’IRGIB Academia…</div>}><AcademiaApp /></Suspense>;
}
