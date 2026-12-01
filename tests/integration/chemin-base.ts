import path from "node:path";
import os from "node:os";

/**
 * Base SQLite de test ISOLEE (AUD-005). Les tests d'integration ne touchent
 * jamais la base de developpement : ils tournent sur un fichier jetable, cree
 * puis detruit par le global-setup Vitest.
 */
export const CHEMIN_BASE_TEST = path.resolve(os.tmpdir(), "flowrun-vitest", "integration.db");

/** URL brute (fichier) pour `prisma db push`. */
export const URL_BASE_TEST = `file:${CHEMIN_BASE_TEST}`;

/**
 * URL applicative des tests. **Pas de `connection_limit=1`** (CA-09) : le pool
 * reste multi-connexions, comme en exploitation (le `.env` n'en fixe aucun). Les
 * tests de concurrence éprouvent donc la configuration réelle ; la résistance aux
 * conflits de verrou SQLite repose sur `busy_timeout` (WAL) et sur le réessai
 * applicatif (`executerAvecReessais`), non sur une sérialisation artificielle.
 */
export const URL_BASE_TEST_RUNTIME = `${URL_BASE_TEST}?socket_timeout=20`;

export const SUFFIXES_SQLITE = ["", "-journal", "-wal", "-shm"];
