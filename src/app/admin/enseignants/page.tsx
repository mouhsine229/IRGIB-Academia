import { CreateAccountForm } from "@/components/create-account-form";
import { Pagination, pageNumber } from "@/components/pagination";
import { PageHead } from "@/components/space";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function Teachers({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole("ADMIN");
  const page = pageNumber((await searchParams).page);
  const size = 50;
  const [teachers, total, classes] = await Promise.all([
    db.teacher.findMany({ skip: (page - 1) * size, take: size, orderBy: [{ user: { lastName: "asc" } }, { id: "asc" }], include: { user: true, _count: { select: { assignments: true, sessions: true } } } }),
    db.teacher.count(),
    db.academicClass.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return <main className="page">
    <PageHead kicker="Gestion des comptes" title="Enseignants" subtitle="Comptes et charge pédagogique." />
    <div className="grid-main">
      <CreateAccountForm classes={classes} />
      <section className="card">
        <h2>Enseignants enregistrés</h2>
        {teachers.length ? <div className="table-wrap"><table>
          <thead><tr><th>Identifiant</th><th>Enseignant</th><th>Affectations</th><th>Sessions</th></tr></thead>
          <tbody>{teachers.map(t => <tr key={t.id}>
            <td>{t.user.login}</td><td><a href={`/admin/personnes/${t.user.id}`}><strong>{t.user.firstName} {t.user.lastName}</strong></a></td>
            <td>{t._count.assignments}</td><td>{t._count.sessions}</td>
          </tr>)}</tbody>
        </table></div> : <div className="empty">Aucun enseignant sur cette page.</div>}
        <Pagination page={page} total={total} size={size} path="/admin/enseignants" />
      </section>
    </div>
  </main>;
}
