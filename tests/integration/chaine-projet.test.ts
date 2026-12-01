import { describe, it, expect, beforeAll } from "vitest";
import {
  prisma, preparerBaseTest, creerClient, creerFournisseur, creerProjet, creerCompte, creerCollaborateur,
} from "./support";
import { attribuerNumero } from "@/lib/numerotation";
import { rentabiliteProjet } from "@/lib/rentabilite";

/**
 * Chaîne 3 — RH → feuille de temps → coût projet, et agrégation de rentabilité.
 *
 * Résout la réserve de l'audit (06) : la valorisation temps→coût n'est PAS
 * câblée au coût projet, par choix d'entreprise (salaire mensuel, pas de coût
 * horaire). Ce test le PROUVE : ajouter des feuilles de temps ne change pas le
 * coût réel. Le coût réel agrège bien dépenses + factures fournisseurs.
 */

beforeAll(preparerBaseTest);

async function creerFactureClient(projetId: string, clientId: string, totalHT: number) {
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, "FACTURE");
    return tx.pieceVente.create({
      data: {
        numero, type: "FACTURE", statut: "EMISE", clientId, projetId,
        totalHT, totalTva: 0, totalTTC: totalHT, totalBrutHT: totalHT, creeParId: "usr-x",
      },
    });
  });
}

async function creerDepense(projetId: string, montantHT: number) {
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, "DEPENSE");
    return tx.depense.create({
      data: { numero, objet: "Sous-traitance", statut: "APPROUVEE", projetId, montantHT, montantTTC: montantHT },
    });
  });
}

async function creerFactureFournisseur(projetId: string, fournisseurId: string, totalHT: number) {
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, "FACTURE_FOURNISSEUR");
    return tx.pieceAchat.create({
      data: {
        numero, type: "FACTURE_FOURNISSEUR", statut: "A_PAYER", fournisseurId, projetId,
        totalHT, totalTva: 0, totalTTC: totalHT, creeParId: "usr-x",
      },
    });
  });
}

describe("rentabilité projet et valorisation du temps", () => {
  it("agrège produit facturé, dépenses et factures fournisseurs ; le temps n'entre pas dans le coût", async () => {
    const client = await creerClient();
    const fournisseur = await creerFournisseur();
    const projet = await creerProjet();
    const collaborateur = await creerCollaborateur();

    await creerFactureClient(projet.id, client.id, 5_000_000);
    await creerDepense(projet.id, 800_000);
    await creerFactureFournisseur(projet.id, fournisseur.id, 1_200_000);

    const avant = await rentabiliteProjet(projet.id);
    expect(avant.produitFactureHT).toBe(5_000_000);
    expect(avant.coutsReels).toBe(800_000 + 1_200_000); // 2 000 000
    expect(avant.margeReelle).toBe(5_000_000 - 2_000_000);
    expect(avant.tauxMargeReelle).toBe(60);

    // Saisie de 12 jours de temps sur le projet.
    for (let i = 0; i < 12; i++) {
      await prisma.feuilleTemps.create({
        data: {
          collaborateurId: collaborateur.id, projetId: projet.id,
          date: new Date(), duree: 1, activite: "Intervention", creeParId: "usr-x",
        },
      });
    }

    const apres = await rentabiliteProjet(projet.id);
    // Le coût réel est inchangé : la valorisation temps→coût est hors périmètre.
    expect(apres.coutsReels).toBe(avant.coutsReels);
    expect(apres.margeReelle).toBe(avant.margeReelle);

    // Le temps saisi est bien enregistré et imputé au projet (traçabilité RH).
    const jours = await prisma.feuilleTemps.aggregate({
      where: { projetId: projet.id }, _sum: { duree: true }, _count: true,
    });
    expect(jours._count).toBe(12);
    expect(jours._sum.duree).toBe(12);
  });

  it("neutralise un avoir et un encaissement dans la rentabilité", async () => {
    const client = await creerClient();
    const projet = await creerProjet();
    const compte = await creerCompte();

    const facture = await creerFactureClient(projet.id, client.id, 2_000_000);
    // Avoir de 500 000 → produit net 1 500 000.
    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "AVOIR");
      await tx.pieceVente.create({
        data: {
          numero, type: "AVOIR", statut: "EMIS", clientId: client.id, projetId: projet.id,
          pieceSourceId: facture.id, totalHT: 500_000, totalTva: 0, totalTTC: 500_000, creeParId: "usr-x",
        },
      });
    });
    // Encaissement 1 800 000.
    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT");
      await tx.mouvement.create({
        data: {
          numero, sens: "ENTREE", montant: 1_800_000, compteId: compte.id,
          nature: "ENCAISSEMENT_CLIENT", pieceVenteId: facture.id, projetId: projet.id,
          libelle: "Acompte", creeParId: "usr-x",
        },
      });
    });

    const r = await rentabiliteProjet(projet.id);
    expect(r.produitFactureHT).toBe(2_000_000 - 500_000);
    expect(r.encaisse).toBe(1_800_000);
  });
});
