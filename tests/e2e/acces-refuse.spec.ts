import { test, expect } from "@playwright/test";

/**
 * Tests NÉGATIFS end-to-end (condition d'acceptation n°4) : sans session, ni
 * l'UI ni l'API ne laissent passer. On neutralise l'état d'authentification.
 */
test.use({ storageState: { cookies: [], origins: [] } });

test("une page protégée redirige vers la connexion quand on n'est pas authentifié", async ({ page }) => {
  await page.goto("/finances/tresorerie");
  await expect(page).toHaveURL(/\/connexion/);
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
});

test("l'appel direct à l'API de documents est refusé sans session (401)", async ({ request }) => {
  const reponse = await request.get("/api/documents/n-importe-quel-id");
  expect(reponse.status()).toBe(401);
});

test("la racine protégée redirige vers la connexion", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/connexion/);
});
