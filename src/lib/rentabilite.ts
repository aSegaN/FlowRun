import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type RentabiliteProjet = {
  produitFactureHT: number; // factures client HT, net d'avoirs
  encaisse: number; // TTC encaissé
  coutsReels: number; // dépenses + factures fournisseurs HT imputées
  margeReelle: number; // produitFactureHT - coutsReels
  tauxMargeReelle: number | null;
};

/** Client Prisma utilisable aussi bien hors transaction qu'au sein d'une. */
type ClientPrisma = Pick<Prisma.TransactionClient, "pieceVente" | "mouvement" | "depense" | "pieceAchat">;

/**
 * Rentabilité réelle d'un projet : ce qui a été facturé au client face à ce qui
 * a été réellement dépensé pour le projet. Le budget prévisionnel (budgetVente
 * / budgetCout) reste sur le projet ; ce calcul lui oppose les montants réels.
 *
 * Périmètre du coût réel (choix d'entreprise, cf. audit chaîne 3) : il agrège
 * les dépenses et les factures fournisseurs imputées. Le temps passé (feuilles
 * de temps) n'est PAS valorisé en coût projet : le modèle porte un salaire
 * mensuel, pas un coût horaire, et la masse salariale n'est pas réimputée par
 * projet. La valorisation temps→coût est donc volontairement hors périmètre.
 *
 * Accepte un client transactionnel optionnel pour être testable dans une
 * transaction isolée.
 */
export async function rentabiliteProjet(
  projetId: string,
  client: ClientPrisma = prisma,
): Promise<RentabiliteProjet> {
  const typeFacture = { in: ["FACTURE", "FACTURE_ACOMPTE"] };

  const [facturesHT, avoirsHT, encaissements, depensesImputees, facturesFournisseurs] = await Promise.all([
    client.pieceVente.aggregate({
      where: { projetId, type: typeFacture, statut: { not: "ANNULEE" } },
      _sum: { totalHT: true },
    }),
    client.pieceVente.aggregate({
      where: { projetId, type: "AVOIR", statut: { not: "ANNULE" } },
      _sum: { totalHT: true },
    }),
    client.mouvement.aggregate({
      where: { projetId, nature: "ENCAISSEMENT_CLIENT", sens: "ENTREE", annuleLe: null },
      _sum: { montant: true },
    }),
    // Dépenses approuvées ou payées imputées au projet.
    client.depense.aggregate({
      where: { projetId, statut: { in: ["APPROUVEE", "PAYEE"] } },
      _sum: { montantHT: true },
    }),
    // Factures fournisseurs imputées au projet (hors annulées).
    client.pieceAchat.aggregate({
      where: { projetId, type: "FACTURE_FOURNISSEUR", statut: { not: "ANNULEE" } },
      _sum: { totalHT: true },
    }),
  ]);

  const produitFactureHT = (facturesHT._sum.totalHT ?? 0) - (avoirsHT._sum.totalHT ?? 0);
  const coutsReels = (depensesImputees._sum.montantHT ?? 0) + (facturesFournisseurs._sum.totalHT ?? 0);
  const margeReelle = produitFactureHT - coutsReels;

  return {
    produitFactureHT,
    encaisse: encaissements._sum.montant ?? 0,
    coutsReels,
    margeReelle,
    tauxMargeReelle: produitFactureHT > 0 ? Math.round((margeReelle / produitFactureHT) * 100) : null,
  };
}
