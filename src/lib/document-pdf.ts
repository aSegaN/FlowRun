import "server-only";
import { prisma } from "@/lib/prisma";
import { montantRegleFacture } from "@/lib/reglement";

/** Charge une pièce et toutes les données nécessaires à son impression. */
export async function chargerPieceImprimable(id: string) {
  const piece = await prisma.pieceVente.findUnique({
    where: { id },
    include: {
      client: {
        select: { raisonSociale: true, ninea: true, adresse: true, ville: true, telephone: true },
      },
      lignes: { orderBy: { ordre: "asc" } },
    },
  });
  if (!piece) return null;

  const societe = await prisma.societe.findUnique({ where: { id: "societe" } });
  const estFacture = piece.type === "FACTURE" || piece.type === "FACTURE_ACOMPTE";
  const regle = estFacture ? await montantRegleFacture(piece.id) : 0;

  return {
    piece,
    societe: societe ?? {
      raisonSociale: "FLOW NRG",
      nomCommercial: "FLOW NRG",
      ninea: null,
      rccm: null,
      adresse: null,
      commune: null,
      region: null,
      telephone: null,
      email: null,
      assujettiTva: false,
      mentionFranchise: "",
      piedDePage: null,
    },
    client: piece.client,
    resteAPayer: piece.totalTTC - regle,
  };
}
