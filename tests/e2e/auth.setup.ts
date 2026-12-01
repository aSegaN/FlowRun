import { test as setup, expect } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_MDP } from "./chemin-e2e";

const fichierAuth = "tests/e2e/.auth/admin.json";

/**
 * Parcours nominal de connexion : saisie des identifiants admin → arrivée sur
 * le tableau de bord. L'état de session est enregistré pour les autres specs.
 */
setup("connexion administrateur", async ({ page }) => {
  await page.goto("/connexion");
  await page.locator('input[name="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[name="motDePasse"]').fill(ADMIN_MDP);
  await page.getByRole("button", { name: "Se connecter" }).click();

  // Redirigé vers le tableau de bord, qui salue le prénom de l'admin seedé.
  await expect(page).toHaveURL("http://localhost:3101/");
  await expect(page.getByText(/Abdoulaye Sega/i).first()).toBeVisible();

  await page.context().storageState({ path: fichierAuth });
});
