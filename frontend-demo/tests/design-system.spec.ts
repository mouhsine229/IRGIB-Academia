import { expect, test } from "@playwright/test";

test.describe("Identité, accès et adaptation", () => {
  test("les quatre points d’entrée gardent leur identité de rôle", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel("Numéro matricule")).toBeVisible();
    await expect(page.locator('.login-brand-panel img[alt="IRGIB Academia"]')).toHaveAttribute("src", "/brand/logo-full-dark.png");
    await page.waitForTimeout(300);
    await expect(page.locator(".toast-stack .toast")).toHaveCount(0);

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Connexion administrateur" })).toBeVisible();
    await expect(page.getByLabel("Adresse e-mail institutionnelle")).toBeVisible();

    await page.goto("/enseignant");
    await expect(page.getByRole("heading", { name: "Espace enseignant" })).toBeVisible();
    await expect(page.getByLabel("Identifiant enseignant")).toBeVisible();

    await page.goto("/etudiant");
    await expect(page.getByRole("heading", { name: "Espace étudiant" })).toBeVisible();
    await expect(page.getByLabel("Adresse e-mail ou matricule")).toBeVisible();
  });

  test("le thème clair et sombre bascule et persiste sur le navigateur", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Passer au thème sombre" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("heading", { name: "Connexion administrateur" })).toBeVisible();
    await expect(page.locator(".field input").first()).toHaveCSS("background-color", "rgb(11, 23, 40)");
    await expect(page.locator(".login-inner .eyebrow")).toHaveCSS("color", "rgb(231, 193, 106)");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Passer au thème clair" })).toBeVisible();
    await page.getByRole("button", { name: "Passer au thème clair" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("l’écran de lancement ne réapparaît pas après la première entrée", async ({ page }) => {
    await page.goto("/admin");
    const launch = page.getByRole("status", { name: "Chargement d’IRGIB Academia" });
    await expect(launch).toBeVisible();
    await expect(launch).toBeHidden({ timeout: 3_000 });

    await page.goto("/admin/cours");
    await expect(launch).toBeHidden();
    await expect(page.getByRole("heading", { name: "Connexion administrateur" })).toBeVisible();
  });

  test("le contrôle de mot de passe et la boîte d’aide restent utilisables", async ({ page }) => {
    await page.goto("/admin");
    const password = page.locator('.password-input input[type="password"]');
    await expect(password).toBeVisible();
    await page.getByRole("button", { name: "Afficher" }).click();
    await expect(page.locator('.password-input input[type="text"]')).toBeVisible();

    await page.getByRole("button", { name: "Mot de passe oublié ?" }).click();
    const dialog = page.getByRole("dialog", { name: "Mot de passe oublié" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS("animation-name", "modal-enter");
    await dialog.getByRole("button", { name: "Compris" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("les connexions restent sans débordement aux largeurs courantes", async ({ page }) => {
    for (const path of ["/admin", "/enseignant", "/etudiant"]) {
      await page.goto(path);
      for (const width of [360, 390, 768, 850, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 850 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  });
});

test.describe("Préférence de mouvement", () => {
  test.use({ reducedMotion: "reduce" });

  test("les animations de lancement et de connexion sont coupées", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Connexion administrateur" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    await expect.poll(() => page.locator(".login-form-panel").evaluate(element => getComputedStyle(element).animationName)).toBe("none");
  });
});
