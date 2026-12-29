import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.VISUAL_QA_URL ?? "http://localhost:3201";
const outputDir = path.resolve("validation/visual-qa");
const publicRoutes = [
  ["accueil-activation-etudiant", "/"],
  ["connexion-administration", "/admin"],
  ["connexion-enseignant", "/enseignant"],
  ["activation-enseignant", "/enseignant/activation"],
  ["connexion-etudiant", "/etudiant"],
];
const protectedRoutes = [
  ["dashboard-administration", "/admin"],
  ["dashboard-enseignant", "/enseignant"],
  ["dashboard-etudiant", "/etudiant"],
  ["bibliotheque-etudiant", "/etudiant/bibliotheque"],
  ["lecture-cours", "/etudiant/session/validation-locale"],
  ["creation-cours", "/admin/cours/nouveau"],
  ["evaluation", "/etudiant/session/validation-locale/evaluation"],
  ["resultats", "/etudiant/resultats"],
  ["notifications", "/etudiant/notifications"],
];

await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { baseUrl, capturedAt: new Date().toISOString(), publicScreens: [], themeScreens: [], protectedScreens: [], errors: [] };

try {
  for (const [name, route] of publicRoutes) {
    for (const [viewportName, viewport] of [["desktop", { width: 1440, height: 1000 }], ["mobile", { width: 390, height: 844 }]]) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      page.on("pageerror", error => report.errors.push({ route, message: error.message }));
      page.on("console", message => { if (message.type() === "error") report.errors.push({ route, message: message.text() }); });
      const response = await page.goto(new URL(route, baseUrl).href, { waitUntil: "networkidle" });
      await page.waitForTimeout(1600);
      const metrics = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        heading: document.querySelector("h1")?.textContent?.trim() ?? "",
      }));
      const filename = `${name}-${viewportName}.png`;
      await page.screenshot({ path: path.join(outputDir, filename), fullPage: true, animations: "disabled" });
      report.publicScreens.push({ name, route, viewport: viewportName, filename, httpStatus: response?.status() ?? null, horizontalOverflow: metrics.scrollWidth > metrics.width, ...metrics });
      await page.close();
    }
  }

  for (const [viewportName, viewport] of [["desktop", { width: 1440, height: 1000 }], ["mobile", { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    page.on("pageerror", error => report.errors.push({ route: "/admin", message: error.message }));
    page.on("console", message => { if (message.type() === "error") report.errors.push({ route: "/admin", message: message.text() }); });
    await page.goto(new URL("/admin", baseUrl).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await page.getByRole("button", { name: "Passer au thème sombre" }).click();
    await page.waitForTimeout(280);
    const metrics = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    const filename = `connexion-administration-theme-sombre-${viewportName}.png`;
    await page.screenshot({ path: path.join(outputDir, filename), fullPage: true, animations: "disabled" });
    report.themeScreens.push({ route: "/admin", viewport: viewportName, filename, ...metrics, horizontalOverflow: metrics.scrollWidth > metrics.width });
    await page.close();
  }

  for (const [name, route] of protectedRoutes) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on("pageerror", error => report.errors.push({ route, message: error.message }));
    page.on("console", message => { if (message.type() === "error") report.errors.push({ route, message: message.text() }); });
    const response = await page.goto(new URL(route, baseUrl).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    const state = await page.evaluate(() => ({
      heading: document.querySelector("h1")?.textContent?.trim() ?? "",
      loginVisible: Boolean(document.querySelector(".login-form-panel")),
      profileUnavailable: Boolean(document.querySelector(".login-boot[role=alert]")),
    }));
    report.protectedScreens.push({ name, route, httpStatus: response?.status() ?? null, authenticationRequired: state.loginVisible, ...state });
    await page.close();
  }
} finally {
  await browser.close();
}

report.overflowCount = [...report.publicScreens, ...report.themeScreens].filter(screen => screen.horizontalOverflow).length;
report.pageErrorCount = report.errors.length;
await writeFile(path.join(outputDir, "report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ outputDir, captured: report.publicScreens.length + report.themeScreens.length, protectedRoutes: report.protectedScreens.length, overflowCount: report.overflowCount, pageErrorCount: report.pageErrorCount }, null, 2));
