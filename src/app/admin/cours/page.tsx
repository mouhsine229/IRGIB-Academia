import Link from "next/link";
import { Plus } from "lucide-react";
import { Pagination, pageNumber } from "@/components/pagination";
import { PageHead } from "@/components/space";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function Courses({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole("ADMIN");
  const page = pageNumber((await searchParams).page);
  const size = 50;
  const [rows, total] = await Promise.all([
    db.course.findMany({ skip: (page - 1) * size, take: size, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], include: { _count: { select: { sections: true, sessions: true } } } }),
    db.course.count(),
  ]);
  return <main className="page">
    <PageHead kicker="Catalogue pédagogique" title="Cours" subtitle="Contenus réutilisables et sessions associées."
      action={<Link className="btn btn-primary" href="/admin/cours/nouveau"><Plus size={14} /> Nouveau cours</Link>} />
    <section className="card">
      {rows.length ? <div className="table-wrap"><table>
        <thead><tr><th>Titre</th><th>Matière</th><th>Sections</th><th>Sessions</th><th>Modifié</th></tr></thead>
        <tbody>{rows.map(c => <tr key={c.id}>
          <td><Link href={`/admin/cours/${c.id}`}><strong>{c.title}</strong></Link></td>
          <td>{c.subject}</td><td>{c._count.sections}</td><td>{c._count.sessions}</td><td>{c.updatedAt.toLocaleDateString("fr-FR")}</td>
        </tr>)}</tbody>
      </table></div> : <div className="empty">Aucun cours sur cette page.</div>}
      <Pagination page={page} total={total} size={size} path="/admin/cours" />
    </section>
  </main>;
}
