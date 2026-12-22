export default function Loading() {
  return <main className="page" aria-busy="true" aria-label="Chargement">
    <div className="loading-block" />
    <div className="loading-block" />
    <div className="loading-block" />
    <span role="status" className="sr-only">Chargement en cours</span>
  </main>;
}
