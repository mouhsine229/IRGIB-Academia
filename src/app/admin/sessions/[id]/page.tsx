import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead } from "@/components/space";
import { SessionLifecycle } from "@/components/session-lifecycle";
import { Pagination, pageNumber } from "@/components/pagination";

const date = (value: Date | null) => value?.toLocaleString("fr-FR", { timeZone: "Africa/Porto-Novo" }) ?? "—";

export default async function AdminSession({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;
  const page = pageNumber((await searchParams).page);
  const size = 50;
  const session = await db.session.findUnique({
    where: { id },
    include: { course: true, teacher: { include: { user: true } }, classes: { include: { class: true } }, _count: { select: { enrollments: true } } },
  });
  if (!session) notFound();
  const [rows, reading, evaluating, submitted, expired] = await Promise.all([
    db.enrollment.findMany({
      where: { sessionId: id }, skip: (page - 1) * size, take: size,
      orderBy: [{ student: { user: { lastName: "asc" } } }, { id: "asc" }],
      include: { student: { include: { user: true } } },
    }),
    db.enrollment.count({ where: { sessionId: id, status: "READING" } }),
    db.enrollment.count({ where: { sessionId: id, status: "EVALUATING" } }),
    db.enrollment.count({ where: { sessionId: id, status: "SUBMITTED" } }),
    db.enrollment.count({ where: { sessionId: id, status: { in: ["EXPIRED", "NOT_SUBMITTED"] } } }),
  ]);
  const stats = [["Inscrits", session._count.enrollments], ["Lecture", reading], ["Évaluation", evaluating], ["Soumises", submitted], ["Expirées / non remises", expired]] as const;
  return <main className="page">
    <PageHead kicker="Administration · Session" title={session.course.title}
      subtitle={`${session.teacher.user.firstName} ${session.teacher.user.lastName} · ${session.classes.map(c => c.class.name).join(", ")}`} />
    <section className="stats">{stats.map(([label, value]) => <article key={label} className="card stat">
      <div className="stat-top">{label}</div><div className="stat-value">{value}</div>
    </article>)}</section>
    <section className="card">
      <div className="card-title"><h2>Liste officielle des inscrits</h2>
        <Link className="btn" href={`/api/exports/sessions/${session.id}`}>Exporter CSV</Link>
      </div>
      {rows.length ? <div className="table-wrap"><table>
        <thead><tr>{["Matricule", "Nom", "Prénom", "Classe", "État", "Début", "Remise", "Note /20"].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <td>{row.student.user.login}</td><td>{row.student.user.lastName}</td><td>{row.student.user.firstName}</td>
          <td>{row.classNameSnapshot}</td><td>{row.status}</td><td>{date(row.startedAt)}</td><td>{date(row.submittedAt)}</td><td>{row.score?.toString() ?? "—"}</td>
        </tr>)}</tbody>
      </table></div> : <div className="empty">Aucun inscrit sur cette page.</div>}
      <Pagination page={page} total={session._count.enrollments} size={size} path={`/admin/sessions/${id}`} />
    </section>
    <SessionLifecycle id={session.id} status={session.status} />
  </main>;
}
