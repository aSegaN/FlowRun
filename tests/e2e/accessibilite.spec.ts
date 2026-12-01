import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { appendFileSync } from "node:fs";

/**
 * CA-07 — Audit d'accessibilité WCAG 2.1 AA (axe-core) élargi à ~20 pages
 * représentatives (listes, formulaires, administration, rapports), plus un test
 * de navigation clavier et un test de restitution des erreurs de formulaire.
 * Échec sur toute violation serious/critical.
 */
const RAPPORT = "/tmp/flowrun-a11y.jsonl";
const REGLES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const BLOQUANT = new Set(["serious", "critical"]);

const PAGES_AUTH = [
  "/", "/commercial/factures", "/commercial/devis", "/commercial/devis/nouveau",
  "/achats/demandes", "/achats/demandes/nouvelle", "/achats/commandes", "/achats/factures",
  "/finances/tresorerie", "/projets", "/projets/nouveau", "/rh", "/rh/absences", "/rh/temps",
  "/stocks", "/stocks/articles", "/stocks/mouvements", "/documents", "/tiers", "/tiers/nouveau",
  "/equipements", "/collaborateurs", "/rapports", "/administration",
];

async function auditer(page: import("@playwright/test").Page, url: string) {
  await page.goto(url);
  const resultats = await new AxeBuilder({ page }).withTags(REGLES).analyze();
  const graves = resultats.violations.filter((v) => BLOQUANT.has(v.impact ?? ""));
  for (const v of graves) for (const n of v.nodes) {
    try { appendFileSync(RAPPORT, JSON.stringify({ url, id: v.id, impact: v.impact, target: n.target, summary: n.failureSummary }) + "\n"); } catch { /* ignore */ }
  }
  return graves.map((v) => `${v.id}@${url}`);
}

test.describe("accessibilité WCAG 2.1 AA (serious/critical = 0)", () => {
  test("page de connexion (publique)", async ({ page }) => {
    await page.context().clearCookies();
    expect(await auditer(page, "/connexion")).toEqual([]);
  });

  for (const url of PAGES_AUTH) {
    test(`page authentifiée ${url}`, async ({ page }) => {
      expect(await auditer(page, url)).toEqual([]);
    });
  }
});

test.describe("accessibilité — interactions", () => {
  test("navigation clavier : le focus atteint les champs de connexion", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/connexion");
    await page.keyboard.press("Tab");
    const actif = await page.evaluate(() => document.activeElement?.tagName.toLowerCase());
    expect(["input", "button", "a"]).toContain(actif);
    // Le champ e-mail est focusable et recevable au clavier.
    await page.locator('input[name="email"]').focus();
    await page.keyboard.type("admin@flownrg.sn");
    await expect(page.locator('input[name="email"]')).toHaveValue("admin@flownrg.sn");
  });

  test("restitution accessible d'une erreur de connexion", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/connexion");
    await page.locator('input[name="email"]').fill("inconnu@flownrg.sn");
    await page.locator('input[name="motDePasse"]').fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    // Le message d'erreur est rendu et lisible (texte visible, pas seulement couleur).
    await expect(page.getByText(/identifiants incorrects/i)).toBeVisible();
  });
});
