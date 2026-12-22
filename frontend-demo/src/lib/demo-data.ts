import type { Course, DemoData, Person } from "./types";
import { programClasses } from "./programs";

const people: Person[] = [
  { id: "admin-1", first: "Nadia", last: "Agossou", role: "ADMIN", active: true, code: "ADM-001" },
  { id: "teacher-1", first: "Samuel", last: "Hounkpatin", role: "TEACHER", active: true, code: "ENS-001", subject: "Mathématiques" },
  { id: "teacher-2", first: "Aïcha", last: "Soglo", role: "TEACHER", active: true, code: "ENS-002", subject: "Sciences" },
  ...["Mariam Diallo", "Noah Koffi", "Inès Dossou", "Yann Tchibozo", "Lina Adjovi", "Eli Sènou", "Sarah Gbéto", "Adam Houngbédji", "Nina Zinsou", "Hugo Ahouandjinou", "Aya Dede", "Léo Adékambi", "Maya Tossa", "Ismaël Bio", "Eva Dèdè", "Ibrahim Sika"].map((name, i): Person => ({
    id: `student-${i + 1}`, first: name.split(" ")[0], last: name.split(" ").slice(1).join(" "),
    role: "STUDENT", active: true, code: `ETU-${String(i + 1).padStart(3, "0")}`, classId: `class-${Math.floor(i / 6) + 1}`,
  })),
];
const courseNames = [
  ["Analyse mathématique", "Mathématiques", "Licence 1"],
  ["Introduction aux statistiques", "Mathématiques", "Licence 1"],
  ["Physique générale", "Sciences", "Licence 2"],
  ["Algèbre linéaire", "Mathématiques", "Licence 2"],
  ["Méthodologie scientifique", "Sciences", "Licence 1"],
  ["Probabilités appliquées", "Mathématiques", "Licence 3"],
];
const courses: Course[] = courseNames.map(([title, subject, level], i) => ({
  id: `course-${i + 1}`, title, subject, level, semester: "Semestre 1", year: "2026–2027",
  description: `Un parcours structuré pour maîtriser les fondamentaux de ${title.toLowerCase()}, avec des exemples guidés et des exercices de compréhension.`,
  status: i === 5 ? "Brouillon" : "Publié", teacherId: i === 2 || i === 4 ? "teacher-2" : "teacher-1", updated: `2026-11-${20 - i}`,
  sections: [
    { id: `section-${i}-1`, title: "Introduction et notions essentielles", body: "Une notion mathématique se comprend à travers sa définition, ses propriétés et les situations dans lesquelles elle intervient. Prenons le temps de relier chaque définition à un exemple concret.\n\nDans ce chapitre, nous allons identifier les éléments essentiels, puis les appliquer à une situation simple.", note: "Une définition précise permet de distinguer une propriété générale d’un exemple particulier." },
    { id: `section-${i}-2`, title: "Applications et synthèse", body: "Pour résoudre un problème, commencez par identifier les données disponibles. Choisissez ensuite une méthode adaptée et vérifiez la cohérence du résultat.\n\nPar exemple, la moyenne de 2, 4 et 6 est égale à 4. Cette opération résume une série de valeurs par un indicateur central.", note: "Vérifiez toujours les unités et l’ordre de grandeur du résultat." },
  ],
  questions: [
    { id: `check-${i}-1`, prompt: "Quelle étape précède le choix d’une méthode ?", options: ["Identifier les données", "Arrondir le résultat", "Supprimer les unités"], answer: 0, feedback: "L’identification des données guide le choix de la méthode.", sectionId: `section-${i}-1` },
    { id: `question-${i}-1`, prompt: "Quelle est la moyenne de 2, 4 et 6 ?", options: ["3", "4", "6"], answer: 1, feedback: "La somme vaut 12, puis 12 ÷ 3 = 4." },
    { id: `question-${i}-2`, prompt: "Vrai ou faux. Il faut vérifier la cohérence d’un résultat.", options: ["Vrai", "Faux"], answer: 0, feedback: "Cette vérification permet de repérer des erreurs." },
  ],
  resources: [{ id: `resource-${i}`, name: "Support de démonstration.pdf", type: "application/pdf", size: 1024, preview: "/demo-support.pdf" }],
}));
export function createDemoData(): DemoData {
  const classes = programClasses();
  const sessions: DemoData["sessions"] = [
    { id: "session-1", courseId: "course-1", teacherId: "teacher-1", classIds: ["class-1"], opens: "2026-12-20T08:00", closes: "2027-01-20T17:00", duration: 60, attempts: 1, status: "Ouverte", token: "demo-1" },
    { id: "session-2", courseId: "course-2", teacherId: "teacher-1", classIds: ["class-2"], opens: "2027-01-10T08:00", closes: "2027-02-10T17:00", duration: 45, attempts: 1, status: "Planifiée", token: "demo-2" },
    { id: "session-3", courseId: "course-3", teacherId: "teacher-2", classIds: ["class-3"], opens: "2026-12-12T08:00", closes: "2026-12-30T17:00", duration: 75, attempts: 1, status: "Ouverte", token: "demo-3" },
    { id: "session-4", courseId: "course-4", teacherId: "teacher-1", classIds: ["class-3"], opens: "2026-11-01T08:00", closes: "2026-11-25T17:00", duration: 60, attempts: 1, status: "Clôturée", token: "demo-4" },
    { id: "session-5", courseId: "course-5", teacherId: "teacher-2", classIds: ["class-2"], opens: "2026-11-01T08:00", closes: "2026-11-20T17:00", duration: 45, attempts: 1, status: "Annulée", token: "demo-5" },
    { id: "session-6", courseId: "course-1", teacherId: "teacher-1", classIds: ["class-1"], opens: "2026-10-01T08:00", closes: "2026-10-25T17:00", duration: 60, attempts: 1, status: "Archivée", token: "demo-6" },
  ];
  const enrollments: DemoData["enrollments"] = sessions.flatMap((s, si) => people.filter(p => p.role === "STUDENT" && s.classIds.includes(p.classId ?? "")).map((p, pi) => ({
    id: `enroll-${si}-${pi}`, sessionId: s.id, studentId: p.id,
      status: si === 3 || si === 5 || (si === 0 && pi > 2) ? "Soumis" as const : si === 0 && pi === 1 ? "Lecture en cours" as const : (si === 0 && pi === 2) || (si === 2 && pi === 2) ? "Évaluation en cours" as const : "À commencer" as const,
      section: si === 3 || si === 5 || (si === 0 && pi > 2) ? 2 : si === 0 && pi === 1 ? 1 : 0, checks: {}, answers: {},
      ...(si === 3 || si === 5 || (si === 0 && pi > 2) ? { score: 14 + (pi % 4) * 2, submittedAt: si === 0 ? "2026-12-20" : "2026-11-20" } : {}),
  })));
  return {
    people, classes, courses: structuredClone(courses), sessions, enrollments,
    assignments: courses.slice(0, 5).map((c, i) => ({ id: `assignment-${i + 1}`, courseId: c.id, teacherId: c.teacherId, classIds: [`class-${i % 3 + 1}`], status: i === 0 ? "À examiner" : "Acceptée", note: "Merci de vérifier le contenu pédagogique.", history: [] })),
    notices: [
      { id: "notice-1", personId: "admin-1", title: "Session ouverte", body: "Analyse mathématique est accessible à la formation Licence 1.", href: "/admin/sessions/session-1", category: "Sessions", read: false, date: "2026-12-20" },
      { id: "notice-2", personId: "teacher-1", title: "Nouveau cours attribué", body: "Analyse mathématique vous a été attribué.", href: "/enseignant/mes-cours/course-1", category: "Sessions", read: false, date: "2026-12-20" },
      { id: "notice-3", personId: "student-1", title: "Nouveau cours disponible", body: "Analyse mathématique est ouvert à votre classe.", href: "/etudiant/session/session-1", category: "Sessions", read: false, date: "2026-12-20" },
      { id: "notice-4", personId: "admin-1", title: "Évaluation remise", body: "Les résultats de la session Algèbre linéaire sont disponibles.", href: "/admin/resultats", category: "Évaluations", read: false, date: "2026-12-19" },
    ],
    preferences: { institution: "IRGIB AFRICA", density: "Confortable", notifications: "Activées" },
  };
}
