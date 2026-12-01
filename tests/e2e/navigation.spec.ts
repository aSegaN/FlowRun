import { test, expect } from "@playwright/test";

/**
 * Parcours authentifié (session admin réutilisée) : navigation inter-modules et
 * accès API autorisé. Prouve que l'application sert bien les pages gardées à un
 * utilisateur habilité.
 */

test("navigue vers les factures clients", async ({ page }) => {
  await page.goto("/commercial/factures");
  await expect(page).toHaveURL(/\/commercial\/factures$/);
  await expect(page.getByText("Factures clients").first()).toBeVisible();
});

test("navigue vers la trésorerie", async ({ page }) => {
  await page.goto("/finances/tresorerie");
  await expect(page).toHaveURL(/\/finances\/tresorerie$/);
  await expect(page.getByText("Trésorerie").first()).toBeVisible();
});

test("un admin habilité franchit la garde API (404 sur id inconnu, pas 401/403)", async ({ request }) => {
  // Session admin présente (storageState) : la garde d'autorisation passe ;
  // l'id n'existe pas → 404, et surtout ni 401 ni 403.
  const reponse = await request.get("/api/documents/document-inexistant");
  expect(reponse.status()).toBe(404);
});
