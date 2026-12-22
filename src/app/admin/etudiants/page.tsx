import { StudentImport } from "@/components/student-import";
import { CreateAccountForm } from "@/components/create-account-form";
import { Pagination, pageNumber } from "@/components/pagination";
import { PageHead } from "@/components/space";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function Students({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole("ADMIN");
  const page = pageNumber((await searchParams).page);
  const size = 50;
  const [students, total, classes] = await Promise.all([
    db.student.findMany({ skip: (page - 1) * size, take: size, orderBy: [{ user: { lastName: "asc" } }, { id: "asc" }], include: { user: true, class: true } }),
    db.student.count(),
    db.academicClass.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return <main className="page">
    <PageHead kicker="Gestion des comptes" title="Étudiants" subtitle="Comptes et classe principale." />
    <div className="grid-main">
      <CreateAccountForm classes={classes} />
      <section className="card">
        <h2>Étudiants enregistrés</h2>
        {students.length ? <div className="table-wrap"><table>
          <thead><tr><th>Matricule</th><th>Étudiant</th><th>Classe</th><th>État</th></tr></thead>
          <tbody>{students.map(s => <tr key={s.id}>
            <td>{s.user.login}</td><td><a href={`/admin/personnes/${s.user.id}`}><strong>{s.user.firstName} {s.user.lastName}</strong></a></td>
            <td>{s.class.name}</td><td><span className="badge">{s.user.active ? "Actif" : "Désactivé"}</span></td>
          </tr>)}</tbody>
        </table></div> : <div className="empty">Aucun étudiant sur cette page.</div>}
        <Pagination page={page} total={total} size={size} path="/admin/etudiants" />
      </section>
    </div>
    <StudentImport />
  </main>;
}
