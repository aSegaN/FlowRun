import { defineConfig, devices } from "@playwright/test";
import { BASE_URL_E2E, PORT_E2E, URL_BASE_E2E, SECRET_E2E } from "./tests/e2e/chemin-e2e";

/**
 * E2E navigateur (AUD-005). Un serveur Next de test est démarré sur une base
 * SQLite DÉDIÉE et seedée (global-setup), jamais la base de développement.
 * Le projet `setup` ouvre une session admin et enregistre l'état; les specs
 * authentifiées le réutilisent.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: BASE_URL_E2E,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "tests/e2e/.auth/admin.json" },
      dependencies: ["setup"],
      testIgnore: /.*\.setup\.ts/,
    },
  ],
  webServer: {
    // La base est préparée (push + seed) AVANT `next dev` : Playwright démarre
    // le serveur avant le global-setup, donc la préparation vit dans la commande.
    command: `npx tsx tests/e2e/preparer.ts && npx next dev -p ${PORT_E2E}`,
    url: `${BASE_URL_E2E}/connexion`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: {
      DATABASE_URL: URL_BASE_E2E,
      FLOWRUN_SESSION_SECRET: SECRET_E2E,
    },
  },
});
