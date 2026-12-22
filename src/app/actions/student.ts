"use server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { finalizeExpiredAttempt } from "@/lib/finalize";

async function studentEnrollment(sessionId: string) {
  const user = await currentUser();
  if (!user || user.role !== "STUDENT" || !user.active || user.mustChangePassword) throw new Error("Accès refusé");
  const enrollment = await db.enrollment.findFirst({ where: { sessionId, student: { userId: user.id } }, include: { session: true } });
  if (!enrollment) throw new Error("Inscription introuvable");
  return enrollment;
}

export async function startCourseAction(sessionId: string) {
  const e = await studentEnrollment(sessionId);
  const now = new Date();
  if (now < e.session.opensAt || now >= e.session.closesAt || ["CANCELLED", "ARCHIVED"].includes(e.session.status)) throw new Error("Session indisponible");
  const dueAt = new Date(Math.min(now.getTime() + e.session.durationMinutes * 60_000, e.session.closesAt.getTime()));
  if (!e.startedAt) await db.enrollment.updateMany({ where: { id: e.id, startedAt: null }, data: { startedAt: now, dueAt, status: "READING" } });
  const updated = await db.enrollment.findUniqueOrThrow({ where: { id: e.id } });
  if (updated.dueAt && updated.dueAt <= now) {
    await db.enrollment.update({ where: { id: e.id }, data: { status: "EXPIRED" } });
    throw new Error("Le délai de cette activité est expiré.");
  }
  redirect(`/etudiant/session/${sessionId}`);
}

export async function startAttemptAction(sessionId: string) {
  const e = await studentEnrollment(sessionId);
  const now = new Date();
  if (!e.startedAt || !e.dueAt) throw new Error("Commencez d'abord la lecture du cours.");
  const [sectionCount, requiredCount, answeredCount] = await Promise.all([
    db.courseSection.count({ where: { courseId: e.session.courseId } }),
    db.question.count({ where: { courseId: e.session.courseId, purpose: "READING_CHECK" } }),
    db.readingResponse.count({ where: { enrollmentId: e.id, question: { purpose: "READING_CHECK" } } })
  ]);
  if (e.readingSection < sectionCount || answeredCount < requiredCount) throw new Error("Terminez la lecture et tous les contrôles avant l'évaluation.");
  if (now >= e.dueAt || now >= e.session.closesAt || ["CANCELLED", "ARCHIVED"].includes(e.session.status)) {
    const open = await db.attempt.findFirst({ where: { enrollmentId: e.id, submittedAt: null }, orderBy: { number: "desc" }, select: { id: true } });
    if (open) await finalizeExpiredAttempt(open.id);
    throw new Error("Le délai de cette activité est expiré.");
  }
  const attempt = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${e.id}))::text`;
    const open = await tx.attempt.findFirst({ where: { enrollmentId: e.id, submittedAt: null }, orderBy: { number: "desc" } });
    if (open) return open;
    const count = await tx.attempt.count({ where: { enrollmentId: e.id } });
    if (count >= e.session.maxAttempts) throw new Error("Nombre maximal de tentatives atteint.");
    return tx.attempt.create({ data: { enrollmentId: e.id, number: count + 1, startedAt: now, dueAt: e.dueAt! } });
  });
  await db.enrollment.update({ where: { id: e.id }, data: { status: "EVALUATING" } });
  redirect(`/etudiant/session/${sessionId}/evaluation?tentative=${attempt.id}`);
}

export async function saveAnswerAction(sessionId: string, attemptId: string, fd: FormData) {
  const e = await studentEnrollment(sessionId);
  const questionId = String(fd.get("questionId") ?? "");
  const choice = Number(fd.get("choice"));
  const expired = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${e.id}))::text`;
    const attempt = await tx.attempt.findFirst({ where: { id: attemptId, enrollmentId: e.id, submittedAt: null }, include: { enrollment: { include: { session: true } } } });
    if (!attempt) throw new Error("Tentative fermée ou introuvable.");
    const deadline = new Date(Math.min(attempt.dueAt.getTime(), attempt.enrollment.session.closesAt.getTime()));
    if (new Date() >= deadline) return true;
    const question = await tx.question.findFirst({ where: { id: questionId, courseId: attempt.enrollment.session.courseId, purpose: "ASSESSMENT" } });
    if (!question || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) throw new Error("Réponse invalide.");
    await tx.attemptAnswer.upsert({ where: { attemptId_questionId: { attemptId, questionId } }, create: { attemptId, questionId, choice }, update: { choice, receivedAt: new Date() } });
    return false;
  });
  if (expired) { await finalizeExpiredAttempt(attemptId); throw new Error("Délai de réponse expiré."); }
}

export async function saveReadingCheckAction(sessionId: string, sectionId: string, fd: FormData) {
  const e = await studentEnrollment(sessionId);
  const questionId = String(fd.get("questionId") ?? "");
  const choice = Number(fd.get("choice"));
  if (!e.startedAt || !e.dueAt || new Date() >= e.dueAt || new Date() >= e.session.closesAt) throw new Error("Le délai de lecture est expiré.");
  const question = await db.question.findFirst({ where: { id: questionId, courseId: e.session.courseId, sectionId, purpose: "READING_CHECK" } });
  if (!question || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) throw new Error("Réponse de contrôle invalide.");
  await db.readingResponse.upsert({ where: { enrollmentId_questionId: { enrollmentId: e.id, questionId } }, create: { enrollmentId: e.id, questionId, choice }, update: { choice, receivedAt: new Date() } });
  const section = await db.courseSection.findUniqueOrThrow({ where: { id: sectionId } });
  const required = await db.question.count({ where: { courseId: e.session.courseId, sectionId, purpose: "READING_CHECK" } });
  const received = await db.readingResponse.count({ where: { enrollmentId: e.id, question: { sectionId, purpose: "READING_CHECK" } } });
  if (required && received >= required) await db.enrollment.updateMany({ where: { id: e.id, readingSection: { lt: section.position + 1 } }, data: { readingSection: section.position + 1 } });
}

export async function completeReadingAction(sessionId: string) {
  const e = await studentEnrollment(sessionId);
  if (!e.startedAt || !e.dueAt || new Date() >= e.dueAt || new Date() >= e.session.closesAt) throw new Error("Le délai de lecture est expiré.");
  const sections = await db.courseSection.findMany({ where: { courseId: e.session.courseId }, orderBy: { position: "asc" }, select: { id: true, position: true } });
  const required = await db.question.findMany({ where: { courseId: e.session.courseId, purpose: "READING_CHECK" }, select: { id: true, sectionId: true } });
  const answered = await db.readingResponse.findMany({ where: { enrollmentId: e.id, questionId: { in: required.map(q => q.id) } }, select: { questionId: true } });
  if (answered.length < required.length) throw new Error("Répondez à tous les contrôles de lecture avant de continuer.");
  await db.enrollment.update({ where: { id: e.id }, data: { readingSection: sections.length, status: "READING" } });
  redirect(`/etudiant/session/${sessionId}`);
}

export async function submitAttemptAction(sessionId: string, attemptId: string) {
  const e = await studentEnrollment(sessionId);
  const now = new Date();
  const outcome = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${e.id}))::text`;
    const attempt = await tx.attempt.findFirst({where:{id:attemptId,enrollmentId:e.id,submittedAt:null},include:{answers:true,enrollment:{include:{session:{include:{course:{include:{questions:{where:{purpose:"ASSESSMENT"}}}}}}}}}});
    if (!attempt) return "closed";
    if (now >= attempt.dueAt || now >= attempt.enrollment.session.closesAt) return "expired";
    const questions = attempt.enrollment.session.course.questions;
    const total = questions.reduce((n, q) => n + Number(q.points), 0);
    const earned = attempt.answers.reduce((n, a) => n + (questions.find(q => q.id === a.questionId)?.correctAnswer === a.choice ? Number(questions.find(q => q.id === a.questionId)?.points ?? 0) : 0), 0);
    const score = total ? Math.round(earned / total * 2000) / 100 : 0;
    await tx.attempt.update({ where: { id: attempt.id }, data: { submittedAt: now, score } });
    await tx.enrollment.update({ where: { id: e.id }, data: { status: "SUBMITTED", submittedAt: now, score } });
    return "submitted";
  });
  if (outcome === "expired") { await finalizeExpiredAttempt(attemptId); throw new Error("Délai de soumission expiré."); }
  redirect("/etudiant/resultats?envoye=1");
}
