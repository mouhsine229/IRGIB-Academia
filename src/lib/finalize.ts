import "server-only";
import { db } from "@/lib/db";

function grade(questions: { id: string; correctAnswer: number; points: unknown }[], answers: { questionId: string; choice: number; receivedAt: Date }[], deadline: Date) {
  const total = questions.reduce((n, q) => n + Number(q.points), 0);
  const earned = answers.reduce((n, a) => n + (a.receivedAt <= deadline && questions.find(q => q.id === a.questionId)?.correctAnswer === a.choice ? Number(questions.find(q => q.id === a.questionId)?.points ?? 0) : 0), 0);
  return total ? Math.round(earned / total * 2000) / 100 : 0;
}

export async function finalizeExpiredAttempt(attemptId: string, now = new Date()) {
  return db.$transaction(async tx => {
    const enrollmentId = await tx.attempt.findUnique({ where: { id: attemptId }, select: { enrollmentId: true } });
    if (!enrollmentId) return false;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${enrollmentId.enrollmentId}))::text`;
    const attempt = await tx.attempt.findFirst({where:{id:attemptId,submittedAt:null},include:{answers:true,enrollment:{include:{session:{include:{course:{include:{questions:{where:{purpose:"ASSESSMENT"}}}}}}}}}});
    if (!attempt) return false;
    const deadline = new Date(Math.min(attempt.dueAt.getTime(), attempt.enrollment.session.closesAt.getTime()));
    if (deadline > now) return false;
    const score = grade(attempt.enrollment.session.course.questions, attempt.answers, deadline);
    await tx.attempt.update({ where: { id: attempt.id }, data: { submittedAt: deadline, score } });
    await tx.enrollment.updateMany({ where: { id: attempt.enrollmentId, status: { not: "SUBMITTED" } }, data: { status: "EXPIRED", submittedAt: deadline, score } });
    return true;
  });
}

export async function finalizeDueAttempts(now = new Date()) {
  const sessions = await db.$transaction([
    db.session.updateMany({ where: { status: "SCHEDULED", opensAt: { lte: now }, closesAt: { gt: now } }, data: { status: "OPEN" } }),
    db.session.updateMany({ where: { status: { in: ["SCHEDULED", "OPEN"] }, closesAt: { lte: now } }, data: { status: "CLOSED" } })
  ]);
  const due = await db.attempt.findMany({ where: { submittedAt: null, OR: [{ dueAt: { lte: now } }, { enrollment: { session: { closesAt: { lte: now } } } }] }, select: { id: true }, take: 500 });
  let finalized = 0;
  for (const row of due) if (await finalizeExpiredAttempt(row.id, now)) finalized++;
  const untouched = await db.enrollment.updateMany({ where: { status: { in: ["NOT_STARTED", "READING"] }, session: { closesAt: { lte: now } } }, data: { status: "NOT_SUBMITTED" } });
  const expiredReading = await db.enrollment.updateMany({ where: { status: "READING", dueAt: { lte: now } }, data: { status: "EXPIRED" } });
  return { sessions: sessions.reduce((n, r) => n + r.count, 0), attempts: finalized, notSubmitted: untouched.count, reading: expiredReading.count };
}
