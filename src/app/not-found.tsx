import Link from "next/link";

export default function NotFound() {
  return <main className="page"><section className="card">
    <h1>Page introuvable</h1>
    <p>Cette page n’est pas disponible.</p>
    <Link className="btn" href="/">Retour à l’accueil</Link>
  </section></main>;
}
