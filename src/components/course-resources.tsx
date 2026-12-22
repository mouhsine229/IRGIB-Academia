type Resource = { id: string; originalName: string; mimeType: string; sizeBytes: number };

export function CourseResources({ resources }: { resources: Resource[] }) {
  if (!resources.length) return null;
  return <section className="card course-resources" aria-labelledby="resources-title">
    <h2 id="resources-title">Supports pédagogiques</h2>
    <ul>
      {resources.map(resource => <li key={resource.id}>
        <div>
          <strong>{resource.originalName}</strong>
          <div className="muted">{resource.mimeType === "application/pdf" ? "PDF" : resource.mimeType === "image/png" ? "Image PNG" : "Image JPEG"} · {Math.max(1, Math.ceil(resource.sizeBytes / 1024))} Ko</div>
        </div>
        <a className="btn" href={`/api/resources/${resource.id}`} aria-label={`Télécharger ${resource.originalName}`}>Télécharger</a>
      </li>)}
    </ul>
  </section>;
}
