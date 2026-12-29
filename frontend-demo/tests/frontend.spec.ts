import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = (() => { try { return new URL(supabaseUrl).hostname; } catch { return ""; } })();
const localSupabaseOnly = ["localhost", "127.0.0.1", "[::1]"].includes(supabaseHost);
const localWritesExplicitlyAllowed = process.env.IRGIB_E2E_ALLOW_LOCAL_WRITES === "1";
const supabaseConfigured = Boolean(supabaseUrl && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && localSupabaseOnly && localWritesExplicitlyAllowed);
// Historical selectors/fixtures are retained for traceability. Their six
// updated workflow counterparts live in supabase-workflows.spec.ts.
test.describe.skip("Scénarios historiques remplacés par les parcours connectés actuels", () => {
test.skip(!supabaseConfigured, "Ces scénarios écrivent des données : utilisez une instance Supabase locale (localhost) et définissez IRGIB_E2E_ALLOW_LOCAL_WRITES=1. Une URL distante est toujours ignorée.");
test.use({ viewport: { width: 1440, height: 900 } });
test.describe.configure({ timeout: 180_000 });

test("assistant et dialogues adaptés aux cinq largeurs", async ({ page }) => {
  async function fits() {
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  await page.goto("/admin/cours/nouveau");
  await fits();
  await page.getByLabel("Titre du cours").fill("Formation de recette");
  await page.getByRole("button", { name: "Choisir une filière" }).click();
  await fits();
  await page.getByRole("dialog").getByRole("button", { name: "Administration des affaires" }).click();
  await page.getByLabel("Cycle d’étude").selectOption("Master");
  await page.getByLabel("Année d’étude").selectOption("2");
  await expect(page.getByText(/Aucun étudiant ne correspond/)).toBeVisible();
  await page.getByRole("radio", { name: /Samuel Hounkpatin/ }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await fits();
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByRole("button", { name: "Continuer" }).click();
  await fits();
  await page.getByRole("button", { name: /Questionnaire \/ QCM/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: "Ajouter une question" }).first().click();
  await fits();
  await page.getByLabel("Énoncé").fill("Question de recette");
  await page.getByRole("textbox", { name: "Réponse 1" }).fill("Un");
  await page.getByRole("textbox", { name: "Réponse 2" }).fill("Deux");
  await page.getByRole("radio", { name: "Bonne réponse 1" }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await fits();
});

const pdf = { name: "Support.pdf", mimeType: "application/pdf", buffer: readFileSync("public/demo-support.pdf") };
const photo = { name: "Photo.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=", "base64") };
async function capture(page: Page, name: string) {
  const viewport = page.viewportSize();
  const height = await page.evaluate(() => { window.scrollTo(0, 0); return document.documentElement.scrollHeight; });
  if (viewport) await page.setViewportSize({ width: viewport.width, height: Math.min(2200, Math.max(viewport.height, height)) });
  await page.screenshot({ path: "validation/screenshots/" + name + ".png", animations: "disabled" });
  if (viewport) await page.setViewportSize(viewport);
}
async function switchRole(page: Page, role: string) {
  await page.locator(".demo-menu:visible > summary").click();
  await page.locator(".demo-menu:visible").getByRole("button", { name: role, exact: true }).click();
  const path = role === "Enseignant" ? "/enseignant" : role === "Étudiant" ? "/etudiant" : "/admin";
  await expect(page).toHaveURL(new RegExp(path + "$"));
}
async function teacherReady(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Ajoutez votre photo de profil" });
  await expect(dialog).toBeVisible();
  await dialog.locator('input[type="file"]').setInputFiles(photo);
  await expect(dialog.getByAltText("Aperçu de la photo")).toBeVisible();
  await dialog.getByRole("button", { name: "Enregistrer la photo" }).click();
  await expect(dialog).toHaveCount(0);
}
async function wizardToExercise(page: Page, title: string) {
  const shots = title === "Cours QCM test";
  await page.goto("/admin/cours");
  if (shots) await capture(page, "02-cours");
  await page.getByRole("link", { name: "Créer un cours" }).click();
  if (shots) await capture(page, "03-informations");
  await expect(page.getByLabel("Cycle d’étude")).toBeDisabled();
  await expect(page.getByLabel("Année d’étude")).toBeDisabled();
  await page.getByLabel("Titre du cours").fill(title);
  await page.getByRole("button", { name: "Choisir une filière" }).click();
  if (shots) await capture(page, "04-filieres");
  await page.getByRole("dialog").getByRole("button", { name: "Administration des affaires" }).click();
  await page.getByLabel("Cycle d’étude").selectOption("Master");
  await expect(page.getByLabel("Année d’étude").getByRole("option")).toHaveCount(3);
  await page.getByLabel("Cycle d’étude").selectOption("Licence");
  await expect(page.getByLabel("Année d’étude")).toHaveValue("");
  await page.getByLabel("Année d’étude").selectOption("1");
  await page.getByRole("button", { name: "Administration des affaires" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ingénierie juridique" }).click();
  await expect(page.getByLabel("Cycle d’étude")).toHaveValue("");
  await expect(page.getByLabel("Année d’étude")).toBeDisabled();
  await page.getByRole("button", { name: "Ingénierie juridique" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Administration des affaires" }).click();
  await page.getByLabel("Cycle d’étude").selectOption("Licence");
  await page.getByLabel("Année d’étude").selectOption("1");
  await page.getByRole("radio", { name: /Samuel Hounkpatin/ }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.locator(".field-error[role=alert]")).toContainText("Ajoutez un support");
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByRole("button", { name: "Précédent" }).click();
  await expect(page.getByLabel("Titre du cours")).toHaveValue(title);
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByText("Support.pdf").first()).toBeVisible();
  if (shots) await capture(page, "05-support");
  await page.getByRole("button", { name: "Continuer" }).click();
  if (shots) await capture(page, "06-type-exercice");
}
async function publish(page: Page) {
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByRole("heading", { name: "Vérification" })).toBeVisible();
  await page.getByRole("button", { name: "Publier le cours" }).click();
  await page.getByRole("button", { name: "Voir le cours" }).click();
  await expect(page).toHaveURL(/\/admin\/cours\/course-/);
}
async function openStudentCourse(page: Page, title: string) {
  await switchRole(page, "Étudiant");
  if (title === "Cours exposé test") await capture(page, "17-accueil-etudiant");
  await page.getByRole("navigation").getByRole("link", { name: "Mes cours" }).click();
  await page.getByRole("textbox", { name: "Rechercher" }).fill(title);
  await page.getByRole("link", { name: "Ouvrir le cours" }).click();
  await page.getByRole("button", { name: "Commencer la lecture" }).click();
  await expect(page.getByText("Support.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Accéder à l’exercice" }).click();
}

test("navigation des espaces et redirections historiques", async ({ page }) => {
  await page.goto("/admin");
  await capture(page, "01-administration");
  await page.goto("/admin/affectations");
  await expect(page).toHaveURL(/\/admin\/cours$/);
  await expect(page.getByRole("navigation").getByText("Affectations", { exact: true })).toHaveCount(0);
  await page.goto("/admin/sessions/nouvelle");
  await expect(page).toHaveURL(/\/admin\/cours$/);
  await switchRole(page, "Enseignant");
  await capture(page, "10-photo-enseignant");
  await teacherReady(page);
  await expect(page.getByRole("navigation").getByText("Mes affectations")).toHaveCount(0);
  await page.goto("/enseignant/profil");
  await expect(page.getByText("ENS-001", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Prénom fictif")).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles(photo);
  await page.getByRole("button", { name: "Enregistrer la photo" }).click();
  await expect(page.getByText("Photo enregistrée dans la démonstration.")).toBeVisible();
  await page.goto("/admin/cours");
  await expect(page.getByRole("heading", { name: "Espace différent" })).toBeVisible();
});

test("publication et remise d’un QCM avec barème", async ({ page }) => {
  await wizardToExercise(page, "Cours QCM test");
  await page.getByRole("button", { name: /Questionnaire \/ QCM/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.locator(".field-error[role=alert]")).toContainText("Ajoutez au moins une question");
  await page.getByRole("button", { name: "Ajouter une question" }).first().click();
  await page.getByLabel("Énoncé").fill("Quelle est la somme de 2 et 2 ?");
  await page.getByRole("textbox", { name: "Réponse 1" }).fill("4");
  await page.getByRole("textbox", { name: "Réponse 2" }).fill("5");
  await page.getByRole("radio", { name: "Bonne réponse 1" }).check();
  await page.getByRole("button", { name: "Ajouter une question" }).click();
  await page.getByLabel("Type de question").selectOption("TRUE_FALSE");
  await page.getByLabel("Énoncé").fill("Deux et deux font quatre.");
  await page.getByRole("radio", { name: "Bonne réponse 1" }).check();
  await page.getByLabel("Barème").fill("3");
  await capture(page, "07-questions");
  await page.getByRole("button", { name: "Ajouter une question" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await capture(page, "08-verification");
  await page.getByRole("button", { name: "Publier le cours" }).click();
  await page.getByRole("button", { name: "Voir le cours" }).click();
  await expect(page).toHaveURL(/\/admin\/cours\/course-/);
  await openStudentCourse(page, "Cours QCM test");
  await page.getByRole("radio", { name: "4", exact: true }).check();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("radio", { name: "Vrai", exact: true }).check();
  await page.getByRole("button", { name: "Soumettre mes réponses" }).click();
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page).toHaveURL(/\/etudiant\/resultats$/);
  await expect(page.getByText("20/20", { exact: true }).first()).toBeVisible();
});

test("exposé remis et pièces consultables par enseignant et administration", async ({ page }) => {
  await wizardToExercise(page, "Cours exposé test");
  await page.getByRole("button", { name: /Exposé \/ Travail à rendre/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByLabel("Titre de l’activité").fill("Étude du document");
  await page.getByLabel("Consigne", { exact: true }).fill("Présentez une analyse du document.\n\nAppuyez votre travail sur les notions du support.");
  await capture(page, "09-consigne-expose");
  await publish(page);
  const courseUrl = page.url();
  await openStudentCourse(page, "Cours exposé test");
  await expect(page.getByText(/Présentez une analyse du document/)).toBeVisible();
  await capture(page, "11-remise-etudiant");
  await page.locator('input[type="file"]').setInputFiles([pdf, photo]);
  await page.getByRole("button", { name: "Retirer" }).first().click();
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByLabel("Commentaire facultatif").fill("Mon analyse");
  await page.getByRole("button", { name: "Remettre mon travail" }).click();
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page.getByText("Travail remis")).toBeVisible();
  await capture(page, "12-travail-remis");
  await switchRole(page, "Enseignant");
  await teacherReady(page);
  await capture(page, "16-accueil-enseignant");
  await page.goto("/enseignant/mes-cours");
  await page.getByRole("row").filter({ hasText: "Cours exposé test" }).getByRole("link", { name: "Consulter" }).click();
  await page.getByRole("button", { name: "Consulter le travail" }).first().click();
  await capture(page, "13-pieces-enseignant");
  await page.getByRole("dialog").getByRole("button", { name: "Consulter" }).first().click();
  await expect(page.getByRole("link", { name: "Télécharger" }).last()).toBeVisible();
  await page.getByRole("dialog").last().getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("dialog").last().getByRole("button", { name: "Fermer" }).click();
  await switchRole(page, "Administration");
  await page.goto(courseUrl);
  await page.getByRole("link", { name: "Consulter" }).last().click();
  await page.getByRole("button", { name: "Voir les fichiers" }).click();
  await capture(page, "14-suivi-administration");
  await expect(page.getByRole("dialog").getByText("Mon analyse")).toBeVisible();
});

test("inscription tardive et notification du cours attribué", async ({ page }) => {
  await wizardToExercise(page, "Cours tardif");
  await page.getByRole("button", { name: /Exposé \/ Travail à rendre/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByLabel("Titre de l’activité").fill("Travail");
  await page.getByLabel("Consigne", { exact: true }).fill("Analysez le support.");
  await publish(page);
  await page.goto("/admin/etudiants");
  await page.getByRole("button", { name: "Ajouter un étudiant" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Prénom *").fill("Alex");
  await dialog.getByLabel("Nom *", { exact: true }).fill("Exemple");
  await dialog.getByLabel("Matricule *").fill("ETU-NOUVEAU");
  await dialog.getByRole("button", { name: "Enregistrer en démo" }).click();
  await page.goto("/");
  await page.getByLabel("Numéro matricule").fill("INCONNU");
  await page.getByRole("button", { name: "Vérifier mon matricule" }).click();
  await expect(page.getByText(/Matricule non reconnu/)).toBeVisible();
  await page.getByLabel("Numéro matricule").fill("ETU-NOUVEAU");
  await page.getByRole("button", { name: "Vérifier mon matricule" }).click();
  await page.getByLabel("Nouveau mot de passe").fill("demonstration");
  await page.getByLabel("Confirmer le mot de passe").fill("demonstration");
  await page.getByRole("button", { name: "Terminer l’inscription" }).click();
  await expect(page).toHaveURL(/\/etudiant$/);
  await page.getByRole("navigation").getByRole("link", { name: "Notifications" }).click();
  await expect(page.getByRole("article").filter({ hasText: "Cours tardif" })).toBeVisible();
});

test("assistant responsive et validation des fichiers", async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/admin/cours/nouveau");
    await expect(page.getByRole("heading", { name: "Nouveau cours" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 850 });
  await page.getByLabel("Titre du cours").fill("Test mobile");
  await page.getByRole("button", { name: "Choisir une filière" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ingénierie juridique" }).click();
  await page.getByLabel("Cycle d’étude").selectOption("Licence");
  await page.getByLabel("Année d’étude").selectOption("3");
  await page.getByRole("radio", { name: /Samuel Hounkpatin/ }).check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await capture(page, "15-assistant-mobile");
  await page.locator('input[type="file"]').setInputFiles({ name: "texte.txt", mimeType: "text/plain", buffer: Buffer.from("texte") });
  await expect(page.locator(".field-error[role=alert]")).toContainText("Format");
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await page.getByRole("button", { name: "Supprimer" }).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.locator(".field-error[role=alert]")).toContainText("Ajoutez un support");
});
});
