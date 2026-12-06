import { defineConfig } from "vitest/config";
import path from "node:path";
import { URL_BASE_TEST_RUNTIME } from "./tests/integration/chemin-base";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Les tests d'integration partagent une base SQLite : une execution
    // sequentielle evite les verrous d'ecriture concurrents.
    fileParallelism: false,
    testTimeout: 30000,
    // Base SQLite de test ISOLEE (AUD-005) : jamais la base de developpement.
    // Le global-setup la cree (prisma db push) puis la detruit.
    globalSetup: ["./tests/integration/global-setup.ts"],
    env: {
      DATABASE_URL: URL_BASE_TEST_RUNTIME,
      FLOWRUN_SESSION_SECRET: "test-secret-flowrun-vitest-0123456789",
    },
    // Couverture de code mesurée (CA-06) : provider v8 sur la logique métier.
    // Seuils = plancher sous les valeurs constatées (méthode documentée dans
    // audit/remediation/05_TEST_COVERAGE_REPORT.md), pour détecter une régression
    // de couverture sans être fragile.
    coverage: {
      provider: "v8",
      include: ["src/lib/**"],
      reporter: ["text-summary"],
      thresholds: { lines: 55, branches: 75, statements: 55 },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // `server-only` leve une exception des qu'il est importe hors d'un
      // composant serveur. En test, on le neutralise : ce qu'on verifie, c'est
      // la logique d'autorisation, pas la frontiere client/serveur de Next.
      "server-only": path.resolve(__dirname, "tests/vide.ts"),
    },
  },
});
