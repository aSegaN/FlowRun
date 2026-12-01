import "server-only";
import { prisma } from "@/lib/prisma";
import type { PrestationOption } from "./editeur-lignes";

/** Données communes aux formulaires de pièces de vente (clients, projets, catalogue). */
export async function chargerReferencesVente(): Promise<{
  clients: { id: string; raisonSociale: string; code: string }[];
  projets: { id: string; nom: string; code: string; clientId: string | null }[];
  prestations: PrestationOption[];
  assujettiTva: boolean;
  tauxTvaDefaut: number;
  dureeValiditeDefaut: number;
}> {
  const [clients, projets, prestations, societe] = await Promise.all([
    prisma.tiers.findMany({
      where: { archiveLe: null, natures: { contains: "CLIENT" } },
      select: { id: true, raisonSociale: true, code: true },
      orderBy: { raisonSociale: "asc" },
    }),
    prisma.projet.findMany({
      where: { archiveLe: null },
      select: { id: true, nom: true, code: true, clientId: true },
      orderBy: { creeLe: "desc" },
    }),
    prisma.prestation.findMany({
      where: { archiveLe: null, actif: true },
      select: { id: true, code: true, libelle: true, unite: true, prixUnitaire: true, tauxTva: true },
      orderBy: { libelle: "asc" },
    }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);

  return {
    clients,
    projets,
    prestations,
    assujettiTva: societe?.assujettiTva ?? false,
    tauxTvaDefaut: societe?.tauxTva ?? 18,
    dureeValiditeDefaut: 30,
  };
}
