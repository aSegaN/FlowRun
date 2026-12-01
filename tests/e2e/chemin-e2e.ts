import path from "node:path";
import os from "node:os";

/**
 * Base SQLite dédiée à l'E2E (isolée du développement). Préparée par le
 * global-setup Playwright (`prisma db push` + `npm run db:seed`), servie par le
 * serveur Next de test sur le port 3101.
 */
export const CHEMIN_BASE_E2E = path.resolve(os.tmpdir(), "flowrun-e2e", "e2e.db");
export const URL_BASE_E2E = `file:${CHEMIN_BASE_E2E}`;

export const PORT_E2E = 3101;
export const BASE_URL_E2E = `http://localhost:${PORT_E2E}`;

export const SECRET_E2E = "e2e-secret-flowrun-playwright-0123456789";

/** Identifiants administrateur issus du seed (local, non secret). */
export const ADMIN_EMAIL = "admin@flownrg.sn";
export const ADMIN_MDP = "FlowRun-2026!Admin";

export const SUFFIXES_SQLITE = ["", "-journal", "-wal", "-shm"];
