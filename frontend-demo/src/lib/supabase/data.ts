import type { Assignment, Course, CourseSession, DemoData, Enrollment, Notice, Person, Resource, Role, SessionStatus } from "../types";
import { getSupabaseClient, type InstitutionProfile } from "./client";

type Row = Record<string, unknown>;
const list = (value: unknown): Row[] => Array.isArray(value) ? value as Row[] : [];
const text = (row: Row, key: string, fallback = "") => typeof row[key] === "string" ? row[key] as string : fallback;
const number = (row: Row, key: string, fallback = 0) => {
  const value = row[key];
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return fallback;
};
const flag = (row: Row, key: string) => row[key] === true;
const rowsOf = async (table: string) => {
  const client = getSupabaseClient();
  const result: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from(table).select("*").range(from, from + 999);
    if (error) throw error;
    const page = list(data);
    result.push(...page);
    if (page.length < 1000) return result;
  }
};
const sessionStatus: Record<string, SessionStatus> = { draft: "Brouillon", scheduled: "Planifiée", open: "Ouverte", closed: "Clôturée", cancelled: "Annulée", archived: "Archivée" };
const learningStatus: Record<string, Enrollment["status"]> = { not_started: "À commencer", reading: "Lecture en cours", evaluating: "Évaluation en cours", submitted: "Soumis", expired: "Expiré", not_submitted: "Expiré" };
const roleMap: Record<string, Role> = { admin: "ADMIN", teacher: "TEACHER", student: "STUDENT" };
const dbSessionStatus: Record<SessionStatus, string> = { "Brouillon": "draft", "Planifiée": "scheduled", "Ouverte": "open", "Clôturée": "closed", "Annulée": "cancelled", "Archivée": "archived" };

export async function loadInstitutionData(): Promise<DemoData> {
  const client = getSupabaseClient();
  const [profileRows, registryRows, programRows, classRows, courseRows, courseClassRows, sectionRows, resourceRows, questionRows, keyRows, sessionRows, sessionClassRows, enrollmentRows, attemptRows, answerRows, readingRows, assignmentRows, submissionRows, noticeRows] = await Promise.all([
    "profiles", "student_registry", "academic_programs", "academic_classes", "courses", "course_classes", "course_sections", "course_resources", "questions", "question_keys", "course_sessions", "session_classes", "enrollments", "attempts", "attempt_answers", "reading_responses", "assignments", "assignment_submissions", "notifications",
  ].map(rowsOf));

  // Teacher RLS correctly limits the general profile directory, but the
  // teacher still needs names for students enrolled in their own sessions.
  // Resolve only that scoped roster through the server endpoint, which checks
  // the signed-in teacher and session ownership before using the service key.
  let teacherRosterRows: Row[] = [];
  const { data: { session } } = await client.auth.getSession();
  const signedInProfile = session ? profileRows.find(row => text(row, "id") === session.user.id) : undefined;
  if (session && text(signedInProfile ?? {}, "role") === "teacher") {
    try {
      const response = await fetch("/api/teacher/roster", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`Roster enseignant indisponible (HTTP ${response.status}).`);
      const payload = await response.json() as { students?: unknown };
      teacherRosterRows = list(payload.students);
    } catch (error) {
      // A roster lookup must not make otherwise available courses and sessions
      // disappear when the server permission migration has not run yet.
      console.error("Teacher roster could not be loaded; keeping RLS-visible data.", error);
    }
  }

  const people: Person[] = profileRows.map(row => ({
    id: text(row, "id"), first: text(row, "first_name"), last: text(row, "last_name"), role: roleMap[text(row, "role")] ?? "STUDENT",
    classId: text(row, "class_id") || undefined, active: flag(row, "active"), code: text(row, "matricule", text(row, "id")), email: text(row, "email") || undefined,
    registered: true, subject: text(row, "subject") || undefined,
    photo: text(row, "photo_path") ? { id: text(row, "photo_path"), name: "Photo de profil", type: "image", size: 0, fileKey: text(row, "photo_path"), bucket: "teacher-photos" } : undefined,
  }));
  for (const row of registryRows) {
    if (people.some(person => person.code.toLowerCase() === text(row, "matricule").toLowerCase())) continue;
    people.push({ id: text(row, "matricule"), first: text(row, "first_name"), last: text(row, "last_name"), role: "STUDENT", classId: text(row, "class_id"), active: flag(row, "active"), code: text(row, "matricule"), registered: false });
  }
  for (const row of teacherRosterRows) {
    const id = text(row, "id");
    const code = text(row, "matricule", id);
    if (!id) continue;
    // Replace any registry-only row with the canonical enrollment identity so
    // session and submission records resolve to the same student consistently.
    for (let index = people.length - 1; index >= 0; index -= 1) {
      if (people[index].role === "STUDENT" && (people[index].id === id || people[index].code.toLowerCase() === code.toLowerCase())) people.splice(index, 1);
    }
    people.push({
      id, first: text(row, "first_name"), last: text(row, "last_name"), role: "STUDENT",
      classId: text(row, "class_id") || undefined, active: true, code, registered: true,
    });
  }
  const programs = new Map(programRows.map(row => [text(row, "id"), text(row, "name")]));
  const classes = classRows.map(row => {
    const cycle = text(row, "cycle") as "Licence" | "Master";
    const yearLevel = number(row, "year_level");
    return { id: text(row, "id"), name: text(row, "name"), cycle, yearLevel, program: programs.get(text(row, "program_id")) ?? "", level: `${cycle} ${yearLevel}`, year: text(row, "academic_year") };
  });
  const classIds = new Map<string, string[]>();
  for (const row of courseClassRows) classIds.set(text(row, "course_id"), [...(classIds.get(text(row, "course_id")) ?? []), text(row, "class_id")]);
  const sectionsByCourse = new Map<string, DemoData["courses"][number]["sections"]>();
  for (const row of sectionRows) sectionsByCourse.set(text(row, "course_id"), [...(sectionsByCourse.get(text(row, "course_id")) ?? []), { id: text(row, "id"), title: text(row, "title"), body: text(row, "body"), note: "" }]);
  const resourcesByCourse = new Map<string, Resource[]>();
  for (const row of resourceRows) resourcesByCourse.set(text(row, "course_id"), [...(resourcesByCourse.get(text(row, "course_id")) ?? []), {
    id: text(row, "id"), name: text(row, "original_name"), type: text(row, "mime_type"), size: number(row, "size_bytes"), fileKey: text(row, "storage_path"), bucket: "course-materials",
    ...(text(row, "transcript") ? { transcript: text(row, "transcript") } : {}),
    chapters: Array.isArray(row.chapters) ? row.chapters.filter((chapter): chapter is { title: string; start: number } => Boolean(chapter && typeof chapter === "object" && "title" in chapter && typeof chapter.title === "string" && "start" in chapter && typeof chapter.start === "number")) : [],
  }]);
  const keys = new Map(keyRows.map(row => [text(row, "question_id"), number(row, "correct_index", -1)]));
  const questionsByCourse = new Map<string, Course["questions"]>();
  for (const row of questionRows) questionsByCourse.set(text(row, "course_id"), [...(questionsByCourse.get(text(row, "course_id")) ?? []), {
    id: text(row, "id"), prompt: text(row, "prompt"), options: Array.isArray(row.options) ? row.options.filter((option): option is string => typeof option === "string") : [],
    answer: keys.get(text(row, "id")) ?? -1, feedback: "", sectionId: text(row, "section_id") || undefined,
    kind: text(row, "kind") === "true_false" ? "TRUE_FALSE" : "QCM", points: number(row, "points", 1),
  }]);
  const assignments: Assignment[] = assignmentRows.map(row => ({
    id: text(row, "id"), courseId: text(row, "course_id"), teacherId: text(row, "teacher_id"), classIds: classIds.get(text(row, "course_id")) ?? [],
    status: text(row, "status") === "published" ? "Acceptée" : text(row, "status") === "archived" ? "Correction demandée" : "À examiner", note: text(row, "instructions"), history: [],
  }));
  const assignmentByCourse = new Map(assignments.map(item => [item.courseId, item]));
  const courses: Course[] = courseRows.map(row => {
    const id = text(row, "id");
    const assigned = classes.find(item => classIds.get(id)?.includes(item.id));
    const qs = questionsByCourse.get(id) ?? [];
    const exercise: Course["exercise"] = qs.length
      ? { type: "QCM" }
      : assignmentByCourse.has(id)
        ? { type: "EXPOSE", title: text(assignmentRows.find(row => text(row, "id") === assignmentByCourse.get(id)!.id) ?? {}, "title", "Travail à rendre"), instructions: assignmentByCourse.get(id)!.note }
        : undefined;
    return {
      id, title: text(row, "title"), subject: text(row, "subject"), description: text(row, "description"),
      level: assigned?.level ?? "", cycle: assigned?.cycle, yearLevel: assigned?.yearLevel, program: assigned?.program,
      semester: "", year: assigned?.year ?? "", status: flag(row, "active") ? "Publié" : "Archivé", teacherId: text(row, "teacher_id"),
      sections: sectionsByCourse.get(id) ?? [], questions: qs, resources: resourcesByCourse.get(id) ?? [], updated: text(row, "updated_at"),
      delivery: "Document", exercise,
    };
  });
  const sessionClassIds = new Map<string, string[]>();
  for (const row of sessionClassRows) sessionClassIds.set(text(row, "session_id"), [...(sessionClassIds.get(text(row, "session_id")) ?? []), text(row, "class_id")]);
  const sessions: CourseSession[] = sessionRows.map(row => ({
    id: text(row, "id"), courseId: text(row, "course_id"), teacherId: text(row, "teacher_id"), classIds: sessionClassIds.get(text(row, "id")) ?? [],
    opens: text(row, "opens_at"), closes: text(row, "closes_at"), duration: number(row, "duration_minutes"), attempts: number(row, "max_attempts", 1),
    status: sessionStatus[text(row, "status")] ?? "Brouillon", token: text(row, "id"),
  }));
  const answersByAttempt = new Map<string, Record<string, number>>();
  for (const row of answerRows) answersByAttempt.set(text(row, "attempt_id"), { ...(answersByAttempt.get(text(row, "attempt_id")) ?? {}), [text(row, "question_id")]: number(row, "choice") });
  const latestAttempt = new Map<string, Row>();
  for (const row of [...attemptRows].sort((a, b) => text(a, "started_at").localeCompare(text(b, "started_at")))) latestAttempt.set(text(row, "enrollment_id"), row);
  const checksByEnrollment = new Map<string, Record<string, number>>();
  for (const row of readingRows) checksByEnrollment.set(text(row, "enrollment_id"), { ...(checksByEnrollment.get(text(row, "enrollment_id")) ?? {}), [text(row, "question_id")]: number(row, "choice") });
  const submissionsByStudent = new Map<string, Row>();
  for (const row of submissionRows) submissionsByStudent.set(`${text(row, "assignment_id")}:${text(row, "student_id")}`, row);
  const enrollments: Enrollment[] = enrollmentRows.map(row => {
    const attempt = latestAttempt.get(text(row, "id"));
    const statusValue = text(row, "status");
    const courseId = sessions.find(item => item.id === text(row, "session_id"))?.courseId;
    const relatedCourse = courses.find(item => item.id === courseId);
    // Document courses have no chapter rows; reading_section starts at 0, so
    // comparing it with 0 incorrectly marked them complete on every reload.
    const readingFinished = statusValue === "reading" && (relatedCourse?.sections.length ?? 0) > 0
      && number(row, "reading_section") >= (relatedCourse?.sections.length ?? 0);
    const assignment = assignments.find(item => sessions.some(s => s.courseId === item.courseId && s.id === text(row, "session_id")));
    const submission = assignment ? submissionsByStudent.get(`${assignment.id}:${text(row, "student_id")}`) : undefined;
    const files = submission ? [{ id: text(submission, "id"), name: text(submission, "original_name"), type: "application/octet-stream", size: 0, fileKey: text(submission, "storage_path"), bucket: "student-submissions" as const }] : [];
    return {
      id: text(row, "id"), sessionId: text(row, "session_id"), studentId: text(row, "student_id"),
      status: submission ? "Soumis" : readingFinished ? "Lecture terminée" : learningStatus[statusValue] ?? "À commencer", section: number(row, "reading_section"),
      checks: checksByEnrollment.get(text(row, "id")) ?? {}, answers: attempt ? answersByAttempt.get(text(attempt, "id")) ?? {} : {},
      ...((submission?.grade !== null && submission?.grade !== undefined) || (row.score !== null && row.score !== undefined) ? { score: number(submission ?? row, "grade", number(row, "score")) } : {}),
      ...(attempt ? { attemptId: text(attempt, "id") } : {}),
      ...(text(row, "due_at") ? { dueAt: text(row, "due_at") } : {}),
      ...(attempt ? { startedAt: new Date(text(attempt, "started_at")).getTime(), dueAt: text(attempt, "due_at") } : text(row, "started_at") ? { startedAt: new Date(text(row, "started_at")).getTime() } : {}),
      ...(text(submission ?? {}, "submitted_at") || text(row, "submitted_at") ? { submittedAt: text(submission ?? {}, "submitted_at") || text(row, "submitted_at") } : {}),
      ...(submission ? { submission: { files, comment: "", ...(submission.grade !== null && submission.grade !== undefined ? { grade: number(submission, "grade"), rubricScores: (submission.rubric_scores && typeof submission.rubric_scores === "object" ? submission.rubric_scores : {}) as Record<string, number> } : {}), ...(text(submission, "feedback") ? { feedback: text(submission, "feedback") } : {}), ...(text(submission, "graded_at") ? { gradedAt: text(submission, "graded_at") } : {}) } } : {}),
    };
  });
  const notices: Notice[] = noticeRows.map(row => ({
    id: text(row, "id"), personId: text(row, "user_id"), title: text(row, "title"), body: text(row, "body"), href: text(row, "href"),
    category: text(row, "href").includes("result") ? "Évaluations" : "Sessions", read: Boolean(row.read_at), date: text(row, "created_at"),
  }));
  return { people, classes, courses, assignments, sessions, enrollments, notices, preferences: {} };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const mapById = <T extends { id: string }>(items: T[]) => new Map(items.map(item => [item.id, item]));

export async function persistDataChanges(before: DemoData, after: DemoData, actor: InstitutionProfile) {
  const client = getSupabaseClient();
  const oldPeople = mapById(before.people);
  for (const person of after.people) {
    const previous = oldPeople.get(person.id);
    if (previous && same(previous, person)) continue;
    if (person.role === "STUDENT" && (!previous || !person.registered)) {
      const classId = person.classId;
      if (!classId || !person.code) throw new Error("Le matricule et la classe de l’étudiant sont obligatoires.");
      const { error } = await client.from("student_registry").upsert({ matricule: person.code, class_id: classId, first_name: person.first, last_name: person.last, active: person.active }, { onConflict: "matricule" });
      if (error) throw error;
      continue;
    }
    if (!previous && person.role === "TEACHER") {
      const { data: { session } } = await client.auth.getSession();
      if (!session) throw new Error("Session d’administration absente.");
      const response = await fetch("/api/admin/create-teacher", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ email: person.email, password: person.initialPassword, matricule: person.code, firstName: person.first, lastName: person.last, subject: person.subject }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Création du compte enseignant impossible.");
      continue;
    }
    if (!previous) throw new Error("Type de compte non pris en charge.");
    if (person.id === actor.id && person.role === "ADMIN" || actor.role === "admin") {
      const { error } = await client.rpc("admin_update_profile", { target_id: person.id, p_first_name: person.first, p_last_name: person.last, p_class_id: person.classId ?? null, p_subject: person.subject ?? null, p_is_active: person.active });
      if (error) throw error;
    } else {
      const { error } = await client.from("profiles").update({ first_name: person.first, last_name: person.last, photo_path: person.photo?.fileKey ?? null, subject: person.subject ?? null }).eq("id", person.id);
      if (error) throw error;
    }
  }

  const oldCourses = mapById(before.courses);
  const oldSessions = mapById(before.sessions);
  const persistedSessionIds = new Set<string>();
  for (const course of after.courses) {
    if (same(oldCourses.get(course.id), course)) continue;
    const session = after.sessions.find(item => item.courseId === course.id);
    const { error } = await client.from("courses").upsert({
      id: course.id, title: course.title, subject: course.subject, description: course.description,
      teacher_id: course.teacherId, duration_minutes: session?.duration ?? 60, active: course.status !== "Archivé", created_by: actor.id,
    });
    if (error) throw error;
    const classRows = (after.sessions.find(item => item.courseId === course.id)?.classIds ?? []).map(class_id => ({ course_id: course.id, class_id }));
    const priorClassIds = before.sessions.find(item => item.courseId === course.id)?.classIds ?? [];
    const previous = oldCourses.get(course.id);
    const sections = course.sections.map((section, position) => ({ id: section.id, course_id: course.id, title: section.title, body: section.body, note: section.note, position }));
    const removedSectionIds = (previous?.sections ?? []).filter(section => !course.sections.some(item => item.id === section.id)).map(section => section.id);
    const questions = course.questions.map((question, position) => ({
      id: question.id, course_id: course.id, section_id: question.sectionId ?? null,
      kind: question.kind === "TRUE_FALSE" ? "true_false" : "single_choice",
      purpose: question.sectionId ? "reading_check" : "assessment", prompt: question.prompt,
      options: question.options, points: question.points ?? 1, position,
    }));
    const removedQuestionIds = (previous?.questions ?? []).filter(question => !course.questions.some(item => item.id === question.id)).map(question => question.id);
    const resources = course.resources.filter(resource => resource.fileKey).map(resource => ({
      id: resource.id, course_id: course.id, uploaded_by: actor.id, original_name: resource.name,
      storage_path: resource.fileKey, mime_type: resource.type, size_bytes: resource.size, transcript: resource.transcript ?? null, chapters: resource.chapters ?? [],
    }));
    const sessionChanged = session && !same(oldSessions.get(session.id), session);
    const sessionWrite = sessionChanged
      ? client.from("course_sessions").upsert({ id: session.id, course_id: session.courseId, teacher_id: session.teacherId, status: dbSessionStatus[session.status], opens_at: new Date(session.opens).toISOString(), closes_at: new Date(session.closes).toISOString(), duration_minutes: session.duration, max_attempts: session.attempts })
      : Promise.resolve({ error: null });
    const writes = await Promise.all([
      classRows.length ? client.from("course_classes").upsert(classRows, { onConflict: "course_id,class_id" }) : Promise.resolve({ error: null }),
      ...priorClassIds.filter(id => !classRows.some(row => row.class_id === id)).map(classId => client.from("course_classes").delete().eq("course_id", course.id).eq("class_id", classId)),
      sections.length ? client.from("course_sections").upsert(sections) : Promise.resolve({ error: null }),
      removedSectionIds.length ? client.from("course_sections").delete().in("id", removedSectionIds) : Promise.resolve({ error: null }),
      questions.length ? client.from("questions").upsert(questions) : Promise.resolve({ error: null }),
      removedQuestionIds.length ? client.from("questions").delete().in("id", removedQuestionIds) : Promise.resolve({ error: null }),
      resources.length ? client.from("course_resources").upsert(resources) : Promise.resolve({ error: null }),
      sessionWrite,
    ]);
    const failedWrite = writes.find(result => result.error);
    if (failedWrite?.error) throw failedWrite.error;
    if (sessionChanged && session) persistedSessionIds.add(session.id);
    if (questions.length) {
      const { error: keyError } = await client.from("question_keys").upsert(course.questions.map(question => ({ question_id: question.id, correct_index: question.answer })));
      if (keyError) throw keyError;
    }
  }

  for (const session of after.sessions) {
    if (same(oldSessions.get(session.id), session)) continue;
    if (!persistedSessionIds.has(session.id)) {
      const { error } = await client.from("course_sessions").upsert({ id: session.id, course_id: session.courseId, teacher_id: session.teacherId, status: dbSessionStatus[session.status], opens_at: new Date(session.opens).toISOString(), closes_at: new Date(session.closes).toISOString(), duration_minutes: session.duration, max_attempts: session.attempts });
      if (error) throw error;
    }
    const oldClassIds = oldSessions.get(session.id)?.classIds ?? [];
    const classWrites = await Promise.all([
      ...session.classIds.filter(id => !oldClassIds.includes(id)).map(class_id => client.from("session_classes").upsert({ session_id: session.id, class_id }, { onConflict: "session_id,class_id" })),
      ...oldClassIds.filter(id => !session.classIds.includes(id)).map(classId => client.from("session_classes").delete().eq("session_id", session.id).eq("class_id", classId)),
    ]);
    const failedClassWrite = classWrites.find(result => result.error);
    if (failedClassWrite?.error) throw failedClassWrite.error;
  }

  const oldAssignments = mapById(before.assignments);
  for (const assignment of before.assignments) {
    const course = after.courses.find(item => item.id === assignment.courseId);
    if (course?.exercise?.type === "EXPOSE") continue;
    const { error } = await client.from("assignments").delete().eq("id", assignment.id);
    if (error) throw error;
  }
  for (const assignment of after.assignments) {
    if (same(oldAssignments.get(assignment.id), assignment)) continue;
    const course = after.courses.find(item => item.id === assignment.courseId);
    if (course?.exercise?.type !== "EXPOSE") continue;
    const { error } = await client.from("assignments").upsert({ id: assignment.id, course_id: assignment.courseId, teacher_id: assignment.teacherId, title: course?.exercise?.type === "EXPOSE" ? course.exercise.title : course?.title ?? "Travail", instructions: course?.exercise?.type === "EXPOSE" ? course.exercise.instructions : assignment.note, due_at: after.sessions.find(s => s.courseId === assignment.courseId)?.closes ?? null, status: assignment.status === "Acceptée" ? "published" : assignment.status === "Correction demandée" ? "completed" : "preparing" });
    if (error) throw error;
  }

  const oldEnrollments = mapById(before.enrollments);
  for (const enrollment of after.enrollments) {
    const previous = oldEnrollments.get(enrollment.id);
    if (previous && same(previous, enrollment)) continue;
    const rubric = enrollment.submission?.rubricScores;
    if (enrollment.submission && rubric && (!same(previous?.submission?.rubricScores ?? {}, rubric) || previous?.submission?.feedback !== enrollment.submission.feedback)) {
      const { error } = await client.rpc("grade_assignment_submission", { p_submission_id: enrollment.submission.files[0]?.id, p_rubric_scores: rubric, p_feedback: enrollment.submission.feedback ?? "" });
      if (error) throw error;
    }
    const session = after.sessions.find(item => item.id === enrollment.sessionId);
    const course = after.courses.find(item => item.id === session?.courseId);
    const needsAttempt = course?.exercise?.type === "EXPOSE" ? !enrollment.dueAt : !enrollment.attemptId;
    if (enrollment.status === "Évaluation en cours" && needsAttempt) {
      const { data, error } = course?.exercise?.type === "EXPOSE"
        ? await client.rpc("start_essay_attempt", { eid: enrollment.id })
        : await client.rpc("start_exam_attempt", { sid: enrollment.sessionId });
      if (error) throw error;
      if (course?.exercise?.type === "EXPOSE") enrollment.dueAt = String(data);
      else enrollment.attemptId = String(data);
      enrollment.startedAt = Date.now();
    }
    if (enrollment.answers && !same(previous?.answers ?? {}, enrollment.answers)) {
      if (enrollment.attemptId) for (const [questionId, choice] of Object.entries(enrollment.answers)) {
        if (previous?.answers[questionId] === choice) continue;
        const { error } = await client.rpc("save_exam_answer", { aid: enrollment.attemptId, qid: questionId, answer_index: choice });
        if (error) throw error;
      }
    }
    if (enrollment.status === "Soumis" && enrollment.attemptId && previous?.status !== "Soumis") {
      const { error } = await client.rpc("submit_exam_attempt", { aid: enrollment.attemptId });
      if (error) throw error;
    } else if (enrollment.status === "Expiré" && previous?.status === "Évaluation en cours" && previous.dueAt && course?.exercise?.type === "EXPOSE") {
      const { error } = await client.rpc("expire_essay_attempt", { eid: enrollment.id });
      if (error) throw error;
    } else if (enrollment.status === "Lecture en cours" || enrollment.status === "Lecture terminée") {
      const { error } = await client.rpc("save_reading_progress", { eid: enrollment.id, section_position: enrollment.section, responses: enrollment.checks });
      if (error) throw error;
    }
  }

  const oldNotices = mapById(before.notices);
  const newNotices: Notice[] = [];
  const changedReadNoticeIds: string[] = [];
  const changedUnreadNoticeIds: string[] = [];
  for (const notice of after.notices) {
    if (same(oldNotices.get(notice.id), notice)) continue;
    if (!oldNotices.has(notice.id)) {
      newNotices.push(notice);
    } else {
      (notice.read ? changedReadNoticeIds : changedUnreadNoticeIds).push(notice.id);
    }
  }
  if (newNotices.length) {
    const { error } = await client.from("notifications").insert(newNotices.map(notice => ({
      id: notice.id, user_id: notice.personId, title: notice.title, body: notice.body, href: notice.href,
      read_at: notice.read ? new Date().toISOString() : null,
    })));
    if (error) throw error;
  }
  const noticeUpdates = await Promise.all([
    changedReadNoticeIds.length ? client.from("notifications").update({ read_at: new Date().toISOString() }).in("id", changedReadNoticeIds).eq("user_id", actor.id) : Promise.resolve({ error: null }),
    changedUnreadNoticeIds.length ? client.from("notifications").update({ read_at: null }).in("id", changedUnreadNoticeIds).eq("user_id", actor.id) : Promise.resolve({ error: null }),
  ]);
  const failedNoticeUpdate = noticeUpdates.find(result => result.error);
  if (failedNoticeUpdate?.error) throw failedNoticeUpdate.error;

  for (const enrollment of after.enrollments) {
    if (!enrollment.submission?.files.length) continue;
    const previous = oldEnrollments.get(enrollment.id);
    if (previous?.submission && same(previous.submission, enrollment.submission)) continue;
    const session = after.sessions.find(item => item.id === enrollment.sessionId);
    const assignment = after.assignments.find(item => item.courseId === session?.courseId);
    if (!assignment) throw new Error("Le travail associé à ce cours est introuvable.");
    const resource = enrollment.submission.files[0];
    const { error } = await client.from("assignment_submissions").insert({ assignment_id: assignment.id, student_id: enrollment.studentId, storage_path: resource.fileKey, original_name: resource.name });
    if (error) throw error;
    const { error: submitError } = await client.rpc("submit_essay_attempt", { eid: enrollment.id });
    if (submitError) throw submitError;
  }
}

export function currentRole(profileRole: string): Role | null { return roleMap[profileRole] ?? null; }
