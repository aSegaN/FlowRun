import "server-only";
import { prisma } from "@/lib/prisma";

function uniques(ids: (string | null | undefined)[]): string[] {
  return [...new Set(ids.filter((x): x is string => Boolean(x)))];
}

/** Résout des ids de collaborateurs en « Prénom Nom », en une requête. */
export async function nomsCollaborateurs(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const propres = uniques(ids);
  if (propres.length === 0) return new Map();
  const collaborateurs = await prisma.collaborateur.findMany({
    where: { id: { in: propres } },
    select: { id: true, nom: true, prenom: true },
  });
  return new Map(collaborateurs.map((c) => [c.id, `${c.prenom} ${c.nom}`]));
}

/** Résout des ids de sites en nom. */
export async function nomsSites(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const propres = uniques(ids);
  if (propres.length === 0) return new Map();
  const sites = await prisma.site.findMany({ where: { id: { in: propres } }, select: { id: true, nom: true } });
  return new Map(sites.map((s) => [s.id, s.nom]));
}

/** Résout des ids de projets en nom. */
export async function nomsProjets(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const propres = uniques(ids);
  if (propres.length === 0) return new Map();
  const projets = await prisma.projet.findMany({ where: { id: { in: propres } }, select: { id: true, nom: true } });
  return new Map(projets.map((p) => [p.id, p.nom]));
}
