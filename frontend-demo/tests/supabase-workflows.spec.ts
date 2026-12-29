import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const host = (() => { try { return new URL(supabaseUrl).hostname.replace(/^\[|\]$/g, ""); } catch { return ""; } })();
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const admin = { email: process.env.IRGIB_E2E_ADMIN_EMAIL ?? "", password: process.env.IRGIB_E2E_ADMIN_PASSWORD ?? "" };
const teacher = { id: process.env.IRGIB_E2E_TEACHER_ID ?? "", password: process.env.IRGIB_E2E_TEACHER_PASSWORD ?? "" };
const student = { matricule: process.env.IRGIB_E2E_STUDENT_MATRICULE ?? "", password: process.env.IRGIB_E2E_STUDENT_PASSWORD ?? "" };
const lateStudentMatricule = process.env.IRGIB_E2E_NEW_STUDENT_MATRICULE ?? "";
const lateStudentPassword = process.env.IRGIB_E2E_NEW_STUDENT_PASSWORD ?? "";
const program = process.env.IRGIB_E2E_PROGRAM ?? "";
const cycle = process.env.IRGIB_E2E_CYCLE ?? "";
const year = process.env.IRGIB_E2E_YEAR ?? "";
const localWrites = process.env.IRGIB_E2E_ALLOW_LOCAL_WRITES === "1";
const enabled = ["localhost", "127.0.0.1", "::1"].includes(host) && !!publishableKey && localWrites
  && !!admin.email && !!admin.password && !!teacher.id && !!teacher.password
  && !!student.matricule && !!student.password && !!program && !!cycle && !!year;
const accounts = {
  admin: { url: "/admin", label: "Adresse e-mail institutionnelle", value: admin.email, password: admin.password },
  teacher: { url: "/enseignant", label: "Identifiant enseignant", value: teacher.id, password: teacher.password },
  student: { url: "/etudiant", label: "Adresse e-mail ou matricule", value: student.matricule, password: student.password },
} as const;
const pdf = { name: "Support-e2e.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF") };
let courseTitle = "";
let adminSessionPath = "";

async function signIn(page: Page, role: keyof typeof accounts) {
  const account = accounts[role];
  await page.goto(account.url);
  await page.getByLabel(account.label).fill(account.value);
  await page.getByLabel("Mot de passe").fill(account.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
}

async function publishQcm(page: Page) {
  courseTitle = `QA Supabase ${Date.now()}`;
  await page.goto("/admin/cours/nouveau");
  await page.getByLabel("Titre du cours").fill(courseTitle);
  await page.getByRole("button", { name: "Choisir une filière" }).click();
  await page.getByRole("dialog").getByRole("button", { name: program, exact: true }).click();
  await page.getByLabel("Cycle d’étude").selectOption(cycle);
  await page.getByLabel("Année d’étude").selectOption(year);
  await page.getByRole("radio", { name: new RegExp(teacher.id, "i") }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: /Questionnaire \/ QCM/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: "Ajouter une question" }).click();
  await page.getByLabel("Énoncé").fill("Quelle est la somme de 2 et 2 ?");
  await page.getByRole("textbox", { name: "Réponse 1" }).fill("4");
  await page.getByRole("textbox", { name: "Réponse 2" }).fill("5");
  await page.getByRole("radio", { name: "Bonne réponse 1" }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByRole("heading", { name: "Vérification" })).toBeVisible();
  await page.getByRole("button", { name: "Publier le cours" }).click();
  await expect(page.getByRole("dialog", { name: "Cours publié" })).toBeVisible();
  await page.getByRole("button", { name: "Voir le cours" }).click();
  await page.goto("/admin/sessions");
  const row = page.getByRole("row").filter({ hasText: courseTitle });
  await expect(row).toBeVisible();
  await row.getByRole("link", { name: "Consulter" }).click();
  adminSessionPath = new URL(page.url()).pathname;
}

async function publishExpose(page: Page) {
  courseTitle = `QA Exposé ${Date.now()}`;
  await page.goto("/admin/cours/nouveau");
  await page.getByLabel("Titre du cours").fill(courseTitle);
  await page.getByRole("button", { name: "Choisir une filière" }).click();
  await page.getByRole("dialog").getByRole("button", { name: program, exact: true }).click();
  await page.getByLabel("Cycle d’étude").selectOption(cycle);
  await page.getByLabel("Année d’étude").selectOption(year);
  await page.getByRole("radio", { name: new RegExp(teacher.id, "i") }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: /Exposé \/ Travail à rendre/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByLabel("Titre de l’activité").fill("Travail de recette");
  await page.getByLabel("Consigne", { exact: true }).fill("Déposez le fichier de recette.");
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: "Publier le cours" }).click();
  await expect(page.getByRole("dialog", { name: "Cours publié" })).toBeVisible();
  await page.getByRole("button", { name: "Voir le cours" }).click();
  await page.goto("/admin/sessions");
  const row = page.getByRole("row").filter({ hasText: courseTitle });
  await expect(row).toBeVisible();
  await row.getByRole("link", { name: "Consulter" }).click();
  adminSessionPath = new URL(page.url()).pathname;
}

async function openCourseAsStudent(page: Page) {
  await page.goto("/etudiant/mes-cours");
  const card = page.locator(".course-card").filter({ hasText: courseTitle });
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "Ouvrir le cours" }).click();
}

async function saveTeacherPhotoIfPrompted(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Ajoutez votre photo de profil" });
  if (!await dialog.count()) return;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=", "base64");
  await dialog.locator('input[type="file"]').setInputFiles({ name: "teacher-e2e.png", mimeType: "image/png", buffer: png });
  await dialog.getByRole("button", { name: "Enregistrer la photo" }).click();
  await expect(dialog).toHaveCount(0);
}

test.describe("Parcours métier Supabase en environnement local", () => {
  test.skip(!enabled, "Instance Supabase locale et comptes de recette requis. Voir validation/SUPABASE_E2E_SETUP.md. Les URL distantes ne sont jamais testées en écriture.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ viewport: { width: 1440, height: 900 } });

  test("1 — connexion admin, enseignant et étudiant, avec refus des autres espaces", async ({ browser }) => {
    for (const role of ["admin", "teacher", "student"] as const) {
      const page = await browser.newPage();
      await signIn(page, role);
      if (role === "admin") {
        await page.goto("/admin/affectations");
        await expect(page).toHaveURL(/\/admin\/cours$/);
        await page.goto("/admin/sessions/nouvelle");
        await expect(page).toHaveURL(/\/admin\/cours$/);
      } else if (role === "teacher") {
        await page.goto("/enseignant/affectations");
        await expect(page).toHaveURL(/\/enseignant\/mes-cours$/);
      }
      await page.goto(role === "admin" ? "/enseignant" : "/admin");
      await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await page.close();
    }
  });

  test("2 — admin : consultation étudiant, création, enseignant assigné et publication de session", async ({ page }) => {
    await signIn(page, "admin");
    await page.goto("/admin/etudiants");
    await expect(page.getByText(student.matricule, { exact: true })).toBeVisible();
    await publishQcm(page);
    await expect(page.getByRole("heading", { name: courseTitle })).toBeVisible();
    await expect(page.getByText("Liste des inscrits")).toBeVisible();
    await page.goto("/admin/notifications");
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  });

  test("3 — enseignant : consultation du cours affecté, du document et des participants", async ({ page }) => {
    test.skip(!adminSessionPath, "Le scénario 2 doit publier le cours de recette avant cette vérification.");
    await signIn(page, "teacher");
    await saveTeacherPhotoIfPrompted(page);
    await page.goto("/enseignant/mes-cours");
    const row = page.getByRole("row").filter({ hasText: courseTitle });
    await expect(row).toBeVisible();
    await row.getByRole("link", { name: "Consulter" }).click();
    await expect(page.getByText("Documents", { exact: true })).toBeVisible();
    await expect(page.getByText("Support-e2e.pdf")).toBeVisible();
    await page.goto(adminSessionPath.replace("/admin/sessions/", "/enseignant/sessions/"));
    await expect(page.getByRole("heading", { name: "Liste des inscrits" })).toBeVisible();
  });

  test("4 — étudiant : connexion matricule, cours autorisé et support pédagogique", async ({ page }) => {
    test.skip(!adminSessionPath, "Le scénario 2 doit publier un cours affecté à la classe de l’étudiant de recette.");
    await signIn(page, "student");
    await openCourseAsStudent(page);
    await page.getByRole("button", { name: "Commencer la lecture" }).click();
    await expect(page.getByText("Support-e2e.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Accéder à l’exercice" }).click();
    await expect(page).toHaveURL(/\/etudiant\/session\/[^/]+\/evaluation$/);
  });

  test("5 — évaluation : réponse sauvegardée, chronomètre et résultat après soumission", async ({ page }) => {
    test.skip(!adminSessionPath, "Les scénarios 2 et 4 doivent avoir publié le cours et démarré l’évaluation.");
    await signIn(page, "student");
    const path = adminSessionPath.replace("/admin/sessions/", "/etudiant/session/") + "/evaluation";
    await page.goto(path);
    await expect(page.locator(".timer")).toContainText(/\d{2}:\d{2}/);
    await page.getByRole("radio", { name: "4", exact: true }).check();
    await page.reload();
    await expect(page.getByRole("radio", { name: "4", exact: true })).toBeChecked();
    await expect(page.locator(".timer")).toContainText(/\d{2}:\d{2}/);
    await page.getByRole("button", { name: "Soumettre mes réponses" }).click();
    await page.getByRole("button", { name: "Confirmer", exact: true }).click();
    await expect(page).toHaveURL(/\/etudiant\/resultats$/);
    await expect(page.getByText("20/20", { exact: true })).toBeVisible();
  });

  test("6 — notification persistée, résultats admin et refus REST/Storage anonyme", async ({ page }) => {
    test.skip(!adminSessionPath, "Les scénarios 2 et 5 doivent avoir créé la session et sa remise.");
    await signIn(page, "student");
    await page.goto("/etudiant/notifications");
    await expect(page.getByText(courseTitle)).toBeVisible();
    await page.goto("/etudiant/resultats");
    await expect(page.getByText("20/20", { exact: true })).toBeVisible();
    const rest = await page.request.get(`${supabaseUrl}/rest/v1/profiles?select=id`, { headers: { apikey: publishableKey } });
    if (rest.ok()) expect(await rest.json()).toEqual([]);
    else expect([401, 403]).toContain(rest.status());
    const storage = await page.request.post(`${supabaseUrl}/storage/v1/object/list/course-materials`, {
      headers: { apikey: publishableKey, "Content-Type": "application/json" },
      data: { prefix: "", limit: 1, offset: 0, sortBy: { column: "name", order: "asc" } },
    });
    expect([401, 403]).toContain(storage.status());
    await signIn(page, "admin");
    await page.goto("/admin/resultats");
    await expect(page.getByText("20/20", { exact: true })).toBeVisible();
  });

  test("7 — exposé : remise persistée et pièces visibles par l’enseignant et l’administration", async ({ browser, page }) => {
    await signIn(page, "admin");
    await publishExpose(page);
    await signIn(page, "student");
    await openCourseAsStudent(page);
    await page.getByRole("button", { name: "Commencer la lecture" }).click();
    await page.getByRole("button", { name: "Accéder à l’exercice" }).click();
    await expect(page.getByText("Déposez le fichier de recette.")).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(pdf);
    await page.getByLabel("Commentaire facultatif").fill("Remise de recette isolée");
    await page.getByRole("button", { name: "Remettre mon travail" }).click();
    await page.getByRole("button", { name: "Confirmer", exact: true }).click();
    await expect(page.getByText("Travail remis")).toBeVisible();

    const teacherPage = await browser.newPage();
    await signIn(teacherPage, "teacher");
    await saveTeacherPhotoIfPrompted(teacherPage);
    await teacherPage.goto("/enseignant/mes-cours");
    await teacherPage.getByRole("row").filter({ hasText: courseTitle }).getByRole("link", { name: "Consulter" }).click();
    await teacherPage.getByRole("button", { name: "Consulter le travail" }).click();
    await expect(teacherPage.getByText("Remise de recette isolée")).toBeVisible();
    await expect(teacherPage.getByText("Support-e2e.pdf")).toBeVisible();

    const adminPage = await browser.newPage();
    await signIn(adminPage, "admin");
    await adminPage.goto(adminSessionPath);
    await adminPage.getByRole("button", { name: "Voir les fichiers" }).click();
    await expect(adminPage.getByText("Remise de recette isolée")).toBeVisible();
    await teacherPage.close();
    await adminPage.close();
  });

  test("8 — activation tardive, inscription automatique et notification Realtime", async ({ browser, page }) => {
    test.skip(!lateStudentMatricule || !lateStudentPassword, "Un matricule fictif, actif et non encore réclamé est requis dans IRGIB_E2E_NEW_STUDENT_MATRICULE.");
    await page.goto("/");
    await page.getByLabel("Numéro matricule").fill(lateStudentMatricule);
    await page.getByRole("button", { name: "Vérifier mon matricule" }).click();
    await expect(page.getByText(/Matricule confirmé/)).toBeVisible();
    await page.getByLabel("Nouveau mot de passe").fill(lateStudentPassword);
    await page.getByLabel("Confirmer le mot de passe").fill(lateStudentPassword);
    await page.getByRole("button", { name: "Terminer l’inscription" }).click();
    await expect(page).toHaveURL(/\/etudiant$/);
    await page.goto("/etudiant/notifications");

    const adminPage = await browser.newPage();
    await signIn(adminPage, "admin");
    await publishQcm(adminPage);
    await expect(page.getByText(courseTitle)).toBeVisible();
    await page.goto("/etudiant/mes-cours");
    await expect(page.locator(".course-card").filter({ hasText: courseTitle })).toBeVisible();
    await adminPage.close();
  });

  test("9 — assistant responsive et refus des supports de format interdit", async ({ page }) => {
    await signIn(page, "admin");
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      await page.goto("/admin/cours/nouveau");
      await expect(page.getByRole("heading", { name: "Nouveau cours" })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({ width: 390, height: 850 });
    await page.getByLabel("Titre du cours").fill("QA fichier interdit");
    await page.getByRole("button", { name: "Choisir une filière" }).click();
    await page.getByRole("dialog").getByRole("button", { name: program, exact: true }).click();
    await page.getByLabel("Cycle d’étude").selectOption(cycle);
    await page.getByLabel("Année d’étude").selectOption(year);
    await page.getByRole("radio", { name: new RegExp(teacher.id, "i") }).check();
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.locator('input[type="file"]').setInputFiles({ name: "forbidden.txt", mimeType: "text/plain", buffer: Buffer.from("test") });
    await expect(page.locator(".field-error[role=alert]")).toContainText("Format");
  });
});
