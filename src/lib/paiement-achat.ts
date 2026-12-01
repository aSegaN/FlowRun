import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { statutPaiementFournisseur } from "@/lib/achats";
import { ErreurMetier } from "@/lib/concurrence";

/**
 * Verrouille la facture fournisseur puis renvoie le reste réellement dû
 * (symétrique de `resteImputableVerrouille`, CA-01 côté décaissement). Même
 * stratégie « écriture d'abord » pour rendre le plafond atomique sous SQLite.
 */
export async function resteAPayerVerrouille(
  tx: Prisma.TransactionClient,
  factureId: string,
): Promise<{ totalTTC: number; dejaPaye: number; reste: number }> {
  await tx.pieceAchat.update({ where: { id: factureId }, data: { modifieLe: new Date() } });
  const facture = await tx.pieceAchat.findUniqueOrThrow({ where: { id: factureId } });
  const paye = await tx.mouvement.aggregate({
    where: { pieceAchatId: factureId, sens: "SORTIE", annuleLe: null },
    _sum: { montant: true },
  });
  const dejaPaye = paye._sum.montant ?? 0;
  return { totalTTC: facture.totalTTC, dejaPaye, reste: facture.totalTTC - dejaPaye };
}

/**
 * Recalcule le montant paye et le statut d'une facture fournisseur depuis les
 * mouvements de sortie qui lui sont imputes. Symetrique du reglement client :
 * le « paye » n'est jamais saisi, il se derive des mouvements non annules.
 */
export async function recalculerPaiementFacture(
  tx: Prisma.TransactionClient,
  factureId: string,
): Promise<{ totalPaye: number; statut: string } | null> {
  const facture = await tx.pieceAchat.findUnique({ where: { id: factureId } });
  if (!facture || facture.type !== "FACTURE_FOURNISSEUR") return null;

  const paye = await tx.mouvement.aggregate({
    where: { pieceAchatId: factureId, sens: "SORTIE", annuleLe: null },
    _sum: { montant: true },
  });
  const totalPaye = paye._sum.montant ?? 0;

  // Garde-fou d'invariante (CA-01) : décaissement borné au dû. Rollback si violé.
  if (totalPaye > facture.totalTTC + 1) {
    throw new ErreurMetier(
      `Sur-paiement détecté : ${totalPaye} F CFA payés pour une facture de ${facture.totalTTC} F CFA.`,
    );
  }

  const { statut } = statutPaiementFournisseur(
    facture.totalTTC,
    totalPaye,
    facture.statut === "ANNULEE" ? "ANNULEE" : "A_PAYER",
  );
  await tx.pieceAchat.update({ where: { id: factureId }, data: { statut } });
  return { totalPaye, statut };
}

export async function montantPayeFacture(factureId: string): Promise<number> {
  const paye = await prisma.mouvement.aggregate({
    where: { pieceAchatId: factureId, sens: "SORTIE", annuleLe: null },
    _sum: { montant: true },
  });
  return paye._sum.montant ?? 0;
}
