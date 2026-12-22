import { Suspense } from "react";
import { AcademiaApp } from "@/components/academia-app";
export default function Page() {
  return <Suspense fallback={<div className="boot">Chargement d’IRGIB Academia…</div>}><AcademiaApp /></Suspense>;
}
