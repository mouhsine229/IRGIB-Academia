"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="page"><section className="card">
    <h1>Une erreur est survenue</h1>
    <p>La page n’a pas pu être chargée. Vous pouvez réessayer.</p>
    <button className="btn btn-primary" onClick={reset}>Réessayer</button>
  </section></main>;
}
