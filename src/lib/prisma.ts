import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqliteConfigure: Promise<void> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * Durcissement SQLite pour la concurrence (AUD-007).
 *
 *  - `journal_mode = WAL` : les lectures ne bloquent plus les ecritures, ce qui
 *    supprime la quasi-totalite des « database is locked » sous charge
 *    concurrente ; le reglage est persiste dans le fichier de base.
 *  - `busy_timeout = 5000` : une ecriture qui tombe sur un verrou patiente
 *    jusqu'a 5 s au lieu d'echouer immediatement. Reglage par connexion, donc
 *    rejoue a chaque ouverture.
 *
 * Idempotent et memorise globalement pour ne s'executer qu'une fois par
 * processus. Les erreurs sont ignorees : sur une base non-SQLite ou en cours de
 * demarrage, l'application reste fonctionnelle avec les reglages par defaut.
 */
export function configurerSqlite(client: PrismaClient = prisma): Promise<void> {
  const deja = globalForPrisma.sqliteConfigure;
  if (deja) return deja;
  const promesse = (async () => {
    try {
      // `$queryRawUnsafe` : ces PRAGMA renvoient une ligne (mode / delai), ce
      // que `$executeRawUnsafe` interdit sous SQLite.
      await client.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      await client.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
    } catch {
      // Base indisponible ou moteur non-SQLite : on garde les defauts.
    }
  })();
  globalForPrisma.sqliteConfigure = promesse;
  return promesse;
}

// Applique le durcissement au demarrage de l'application (hors tests, qui
// l'appellent explicitement apres avoir prepare leur base isolee).
if (process.env.NODE_ENV !== "test") {
  void configurerSqlite();
}
