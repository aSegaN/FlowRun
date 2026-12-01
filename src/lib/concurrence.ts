import "server-only";

/**
 * Erreur métier : une invariante financière (plafond de règlement, plafond
 * d'avoir…) est violée. Levée DANS une transaction pour provoquer le rollback,
 * puis récupérée par la server action pour afficher un message. Ne déclenche
 * jamais de réessai (ce n'est pas un conflit de verrou, c'est un refus voulu).
 */
export class ErreurMetier extends Error {
  readonly champ?: string;
  constructor(message: string, champ?: string) {
    super(message);
    this.name = "ErreurMetier";
    this.champ = champ;
  }
}

/**
 * Rejoue `fn` en cas de conflit de verrou SQLite (`SQLITE_BUSY`, write conflict,
 * dépassement de `busy_timeout`). SQLite sérialise les écritures ; sous charge
 * concurrente, une transaction peut échouer à prendre le verrou. On réessaie
 * avec un léger back-off aléatoire. Un refus métier (`ErreurMetier`) n'est
 * jamais réessayé : il est définitif.
 */
export async function executerAvecReessais<T>(fn: () => Promise<T>, maxTentatives = 10): Promise<T> {
  let derniere: unknown;
  for (let tentative = 0; tentative < maxTentatives; tentative++) {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ErreurMetier) throw e;
      const message = String((e as { message?: string })?.message ?? "");
      const code = (e as { code?: string })?.code;
      const estConflitVerrou =
        code === "P2034" || // Prisma: write conflict / deadlock
        /database is locked|SQLITE_BUSY|busy|write conflict|deadlock|could not serialize|Timed out/i.test(message);
      if (!estConflitVerrou || tentative === maxTentatives - 1) throw e;
      derniere = e;
      // Back-off croissant + gigue : laisse la transaction détentrice du verrou commiter.
      await new Promise((r) => setTimeout(r, 25 * (tentative + 1) + Math.random() * 30));
    }
  }
  throw derniere;
}
