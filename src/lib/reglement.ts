import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { statutReglement } from "@/lib/ventes";
import { ErreurMetier } from "@/lib/concurrence";

/**
 * Verrouille la facture puis renvoie le reste réellement imputable (CA-01/CA-02).
 *
 * Sur SQLite, une transaction interactive démarre en mode DEFERRED : une lecture
 * seule ne verrouille rien et deux transactions concurrentes liraient le même
 * « déjà réglé ». On force donc une **écriture d'abord** (`update` de la facture)
 * qui prend le verrou RESERVED/EXCLUSIVE : la transaction suivante attend
 * (`busy_timeout`) la validation de la première, puis lit l'état à jour. C'est
 * ce qui rend le plafond atomique, et non le simple déplacement du contrôle dans
 * `$transaction`.
 *
 * `reste = totalTTC − (encaissements non annulés + avoirs non annulés)`.
 */
export async function resteImputableVerrouille(
  tx: Prisma.TransactionClient,
  factureId: string,
): Promise<{ totalTTC: number; dejaRegle: number; reste: number }> {
  // Écriture-verrou : prend le verrou d'écriture avant toute lecture d'agrégat.
  await tx.pieceVente.update({ where: { id: factureId }, data: { modifieLe: new Date() } });
  const facture = await tx.pieceVente.findUniqueOrThrow({ where: { id: factureId } });
  const [encaisse, avoirs] = await Promise.all([
    tx.mouvement.aggregate({
      where: { pieceVenteId: factureId, sens: "ENTREE", annuleLe: null },
      _sum: { montant: true },
    }),
    tx.pieceVente.aggregate({
      where: { pieceSourceId: factureId, type: "AVOIR", statut: { not: "ANNULE" } },
      _sum: { totalTTC: true },
    }),
  ]);
  const dejaRegle = (encaisse._sum.montant ?? 0) + (avoirs._sum.totalTTC ?? 0);
  return { totalTTC: facture.totalTTC, dejaRegle, reste: facture.totalTTC - dejaRegle };
}

/**
 * Recalcule le montant regle et le statut d'une facture a partir des
 * mouvements de tresorerie qui lui sont imputes. C'est l'application concrete
 * de la regle anti-double-saisie : le « regle » n'est jamais une valeur
 * saisie, c'est toujours la somme des encaissements non annules.
 *
 * Renvoie le total encaisse et le statut recalcule.
 */
export async function recalculerReglementFacture(
  tx: Prisma.TransactionClient,
  factureId: string,
): Promise<{ totalRegle: number; statut: string } | null> {
  const facture = await tx.pieceVente.findUnique({ where: { id: factureId } });
  if (!facture) return null;

  // Seules les factures portent un reglement.
  if (facture.type !== "FACTURE" && facture.type !== "FACTURE_ACOMPTE") {
    return { totalRegle: 0, statut: facture.statut };
  }

  const encaisse = await tx.mouvement.aggregate({
    where: { pieceVenteId: factureId, sens: "ENTREE", annuleLe: null },
    _sum: { montant: true },
  });
  const avoirs = await tx.pieceVente.aggregate({
    where: { pieceSourceId: factureId, type: "AVOIR", statut: { not: "ANNULE" } },
    _sum: { totalTTC: true },
  });

  // Un avoir impute reduit le reste a payer, comme un encaissement.
  const totalRegle = (encaisse._sum.montant ?? 0) + (avoirs._sum.totalTTC ?? 0);

  // Garde-fou d'invariante (CA-01/CA-02) : on n'impute jamais plus que le dû.
  // Levée DANS la transaction d'écriture → rollback de l'opération fautive.
  // (+1 : tolérance d'arrondi au franc, cohérente avec le contrôle amont.)
  if (totalRegle > facture.totalTTC + 1) {
    throw new ErreurMetier(
      `Sur-imputation détectée : ${totalRegle} F CFA imputés pour une facture de ${facture.totalTTC} F CFA.`,
    );
  }

  const { statut } = statutReglement(
    facture.totalTTC,
    totalRegle,
    facture.dateEcheance,
    facture.statut === "BROUILLON" || facture.statut === "ANNULEE" ? facture.statut : "EMISE",
  );

  await tx.pieceVente.update({ where: { id: factureId }, data: { statut } });
  return { totalRegle, statut };
}

/** Total encaisse d'une facture (hors transaction, pour l'affichage). */
export async function montantRegleFacture(factureId: string): Promise<number> {
  const [encaisse, avoirs] = await Promise.all([
    prisma.mouvement.aggregate({
      where: { pieceVenteId: factureId, sens: "ENTREE", annuleLe: null },
      _sum: { montant: true },
    }),
    prisma.pieceVente.aggregate({
      where: { pieceSourceId: factureId, type: "AVOIR", statut: { not: "ANNULE" } },
      _sum: { totalTTC: true },
    }),
  ]);
  return (encaisse._sum.montant ?? 0) + (avoirs._sum.totalTTC ?? 0);
}
