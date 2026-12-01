import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CHEMIN_BASE_E2E, URL_BASE_E2E, SECRET_E2E, SUFFIXES_SQLITE } from "./chemin-e2e";

/**
 * Prépare la base E2E AVANT le démarrage du serveur Next (exécuté en tête de la
 * commande `webServer`, car Playwright lance le serveur avant le global-setup).
 * Crée le dossier, pousse le schéma puis seed (admin + démonstration).
 */
fs.mkdirSync(path.dirname(CHEMIN_BASE_E2E), { recursive: true });
fs.mkdirSync(path.resolve("tests/e2e/.auth"), { recursive: true });
for (const s of SUFFIXES_SQLITE) fs.rmSync(CHEMIN_BASE_E2E + s, { force: true });

const env = { ...process.env, DATABASE_URL: URL_BASE_E2E, FLOWRUN_SESSION_SECRET: SECRET_E2E };

console.log("[e2e] prisma db push → base de test isolée");
execSync("npx prisma db push --skip-generate --accept-data-loss", { stdio: "inherit", env });

console.log("[e2e] seed (admin + données de démonstration)");
execSync("npm run db:seed", { stdio: "inherit", env });

console.log("[e2e] base prête :", CHEMIN_BASE_E2E);
