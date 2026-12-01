import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CHEMIN_BASE_TEST, URL_BASE_TEST, SUFFIXES_SQLITE } from "./chemin-base";

/**
 * Global-setup Vitest : cree une base SQLite de test vierge avant la suite et
 * la detruit apres. Le schema y est pousse via `prisma db push` (aucune
 * migration, base jetable).
 */
function nettoyer() {
  for (const suffixe of SUFFIXES_SQLITE) {
    try {
      fs.rmSync(CHEMIN_BASE_TEST + suffixe, { force: true });
    } catch {
      // fichier absent : rien a faire.
    }
  }
}

export default async function setup() {
  fs.mkdirSync(path.dirname(CHEMIN_BASE_TEST), { recursive: true });
  nettoyer();

  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: URL_BASE_TEST },
  });

  return () => {
    nettoyer();
  };
}
