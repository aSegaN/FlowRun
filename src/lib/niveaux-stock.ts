import "server-only";
import { prisma } from "@/lib/prisma";
import { effetSurSource, effetSurDestination } from "@/lib/stocks";

/**
 * Stock d'un article par magasin, calculé à partir des mouvements non annulés.
 * Clé de la map : `${articleId}|${magasinId}` → quantité.
 */
export async function stocksParArticleMagasin(): Promise<Map<string, number>> {
  const mouvements = await prisma.mouvementStock.findMany({
    select: { articleId: true, magasinId: true, magasinDestId: true, type: true, quantite: true },
  });
  const map = new Map<string, number>();
  const ajoute = (articleId: string, magasinId: string, q: number) => {
    const cle = `${articleId}|${magasinId}`;
    map.set(cle, (map.get(cle) ?? 0) + q);
  };
  for (const m of mouvements) {
    ajoute(m.articleId, m.magasinId, effetSurSource(m.type, m.quantite));
    if (m.magasinDestId) ajoute(m.articleId, m.magasinDestId, effetSurDestination(m.type, m.quantite));
  }
  return map;
}

/** Stock total par article (tous magasins confondus). */
export async function stocksParArticle(): Promise<Map<string, number>> {
  const parAM = await stocksParArticleMagasin();
  const map = new Map<string, number>();
  for (const [cle, q] of parAM) {
    const articleId = cle.split("|")[0]!;
    map.set(articleId, (map.get(articleId) ?? 0) + q);
  }
  return map;
}

/** Stock d'un seul article, par magasin. */
export async function stockArticle(articleId: string): Promise<Map<string, number>> {
  const mouvements = await prisma.mouvementStock.findMany({
    where: { articleId },
    select: { magasinId: true, magasinDestId: true, type: true, quantite: true },
  });
  const map = new Map<string, number>();
  const ajoute = (magasinId: string, q: number) => map.set(magasinId, (map.get(magasinId) ?? 0) + q);
  for (const m of mouvements) {
    ajoute(m.magasinId, effetSurSource(m.type, m.quantite));
    if (m.magasinDestId) ajoute(m.magasinDestId, effetSurDestination(m.type, m.quantite));
  }
  return map;
}
