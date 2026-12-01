import "server-only";
import { prisma } from "@/lib/prisma";

/** En-tête commun aux sous-pages d'un projet (titre, compteurs d'onglets). */
export async function chargerEnteteProjet(projetId: string) {
  const [projet, nbActivites, nbOt, nbPv] = await Promise.all([
    prisma.projet.findUnique({
      where: { id: projetId },
      select: { id: true, nom: true, code: true, statut: true, clientId: true, client: { select: { raisonSociale: true } } },
    }),
    prisma.activite.count({ where: { projetId } }),
    prisma.ordreTravail.count({ where: { projetId } }),
    prisma.pvReception.count({ where: { projetId } }),
  ]);
  if (!projet) return null;
  return { projet, compteurs: { activites: nbActivites, ot: nbOt, pv: nbPv } };
}
