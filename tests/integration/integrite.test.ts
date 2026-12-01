import { describe, it, expect, beforeAll } from "vitest";
import { prisma, preparerBaseTest, creerClient } from "./support";
import { attribuerNumero } from "@/lib/numerotation";

/**
 * Vague 4 — Intégrité : atomicité des transactions (aucun écrit partiel après
 * échec) et absence d'orphelins après suppression en cascade.
 */
beforeAll(preparerBaseTest);

const anneeCourante = new Date().getUTCFullYear();

describe("atomicité des transactions", () => {
  it("n'écrit rien et n'avance pas la séquence si la transaction échoue en cours", async () => {
    const client = await creerClient();
    const numeroSonde = `FAC-SONDE-${Date.now()}`;

    const avant = (await prisma.sequence.findUnique({
      where: { typeCode_annee: { typeCode: "FACTURE", annee: anneeCourante } },
    }))?.dernier ?? 0;

    await expect(
      prisma.$transaction(async (tx) => {
        const numero = await attribuerNumero(tx, "FACTURE");
        await tx.pieceVente.create({
          data: {
            numero, type: "FACTURE", statut: "EMISE", clientId: client.id,
            totalHT: 1000, totalTva: 0, totalTTC: 1000, creeParId: "x",
            notes: numeroSonde,
          },
        });
        throw new Error("echec-volontaire-milieu-transaction");
      }),
    ).rejects.toThrow(/echec-volontaire/);

    // Aucune pièce écrite…
    const sonde = await prisma.pieceVente.findFirst({ where: { notes: numeroSonde } });
    expect(sonde).toBeNull();
    // …et le compteur n'a pas bougé (pas de trou dans la numérotation).
    const apres = (await prisma.sequence.findUnique({
      where: { typeCode_annee: { typeCode: "FACTURE", annee: anneeCourante } },
    }))?.dernier ?? 0;
    expect(apres).toBe(avant);
  });
});

describe("absence d'orphelins après suppression en cascade", () => {
  it("supprime les lignes de vente avec leur pièce (Cascade)", async () => {
    const client = await creerClient();
    const piece = await prisma.pieceVente.create({
      data: {
        numero: `FAC-CASC-${Date.now()}`, type: "FACTURE", statut: "BROUILLON", clientId: client.id,
        totalHT: 2000, totalTva: 0, totalTTC: 2000, creeParId: "x",
        lignes: { create: [{ ordre: 0, designation: "L1", quantite: 1, prixUnitaire: 2000, totalHT: 2000 }] },
      },
      include: { lignes: true },
    });
    const ligneId = piece.lignes[0]!.id;
    expect(await prisma.ligneVente.findUnique({ where: { id: ligneId } })).not.toBeNull();

    await prisma.pieceVente.delete({ where: { id: piece.id } });
    // La ligne ne doit pas survivre à sa pièce.
    expect(await prisma.ligneVente.findUnique({ where: { id: ligneId } })).toBeNull();
  });

  it("détache les mouvements d'une facture supprimée sans les détruire (SetNull)", async () => {
    const client = await creerClient();
    const compte = await prisma.compte.create({ data: { code: `CPT-INT-${Date.now()}`, libelle: "Caisse", type: "CAISSE" } });
    const facture = await prisma.pieceVente.create({
      data: {
        numero: `FAC-SN-${Date.now()}`, type: "FACTURE", statut: "EMISE", clientId: client.id,
        totalHT: 5000, totalTva: 0, totalTTC: 5000, creeParId: "x",
      },
    });
    const mouvement = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT");
      return tx.mouvement.create({
        data: {
          numero, sens: "ENTREE", montant: 5000, compteId: compte.id, nature: "ENCAISSEMENT_CLIENT",
          pieceVenteId: facture.id, libelle: "Enc", creeParId: "x",
        },
      });
    });

    await prisma.pieceVente.delete({ where: { id: facture.id } });
    const apres = await prisma.mouvement.findUnique({ where: { id: mouvement.id } });
    // Le mouvement de trésorerie survit (traçabilité comptable), lien détaché.
    expect(apres).not.toBeNull();
    expect(apres!.pieceVenteId).toBeNull();
  });
});
