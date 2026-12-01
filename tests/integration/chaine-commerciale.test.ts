import { describe, it, expect, beforeAll } from "vitest";
import { prisma, preparerBaseTest, creerClient, creerCompte, creerProjet } from "./support";
import { attribuerNumero } from "@/lib/numerotation";
import {
  calculerPiece, SEQUENCE_PAR_TYPE, peutTransformerEnCommande, peutFacturer,
  peutCreerAvoir, transitionDevisValide, type TypePieceVente,
} from "@/lib/ventes";
import { recalculerReglementFacture, montantRegleFacture } from "@/lib/reglement";

/**
 * Chaîne 1 — Devis → commande → facture → encaissement → avoir (intermodules).
 *
 * Test d'INTEGRATION sur base isolee : on reproduit exactement la logique des
 * server actions (helpers purs de `ventes.ts` + ecritures Prisma + numerotation
 * transactionnelle + recalcul de reglement), et on verifie de bout en bout la
 * coherence statut / numero / totaux ainsi que l'absence d'incoherence.
 */

const LIGNES = [
  { quantite: 10, prixUnitaire: 50_000, remisePct: 0, tauxTva: 18 },
  { quantite: 2, prixUnitaire: 125_000, remisePct: 10, tauxTva: 18 },
];

/** Cree une piece de vente atomiquement (numero + totaux figes + lignes). */
async function creerPiece(opts: {
  type: TypePieceVente;
  statut: string;
  clientId: string;
  projetId?: string | null;
  creeParId: string;
  pieceSourceId?: string | null;
  assujettiTva?: boolean;
  dateEcheance?: Date | null;
}) {
  const assujettiTva = opts.assujettiTva ?? true;
  const totaux = calculerPiece(LIGNES, assujettiTva);
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, SEQUENCE_PAR_TYPE[opts.type]);
    return tx.pieceVente.create({
      data: {
        numero,
        type: opts.type,
        statut: opts.statut,
        clientId: opts.clientId,
        projetId: opts.projetId ?? null,
        pieceSourceId: opts.pieceSourceId ?? null,
        creeParId: opts.creeParId,
        assujettiTva,
        tauxTva: 18,
        dateEcheance: opts.dateEcheance ?? null,
        totalBrutHT: totaux.totalBrutHT,
        totalRemise: totaux.totalRemise,
        totalHT: totaux.totalHT,
        totalTva: totaux.totalTva,
        totalTTC: totaux.totalTTC,
        lignes: {
          create: LIGNES.map((l, i) => ({
            ordre: i,
            designation: `Ligne ${i + 1}`,
            quantite: l.quantite,
            prixUnitaire: l.prixUnitaire,
            remisePct: l.remisePct,
            tauxTva: assujettiTva ? l.tauxTva : 0,
            totalHT: Math.round(l.quantite * l.prixUnitaire * (1 - l.remisePct / 100)),
          })),
        },
      },
      include: { lignes: true },
    });
  });
}

beforeAll(preparerBaseTest);

describe("chaîne commerciale : devis → commande → facture → encaissement", () => {
  it("déroule la chaîne complète avec statuts, filiation et totaux cohérents", async () => {
    const client = await creerClient();
    const projet = await creerProjet();
    const commercial = "usr-commercial";

    const totaux = calculerPiece(LIGNES, true);
    // 10×50000 = 500000 ; 2×125000=250000 −10% = 225000 ; HT = 725000
    expect(totaux.totalHT).toBe(725_000);
    expect(totaux.totalTva).toBe(Math.round(725_000 * 0.18));
    expect(totaux.totalTTC).toBe(totaux.totalHT + totaux.totalTva);

    // 1) Devis
    const devis = await creerPiece({
      type: "DEVIS", statut: "BROUILLON", clientId: client.id, projetId: projet.id, creeParId: commercial,
    });
    expect(devis.numero).toMatch(/^DEV-\d{4}-\d{4}$/);
    expect(devis.totalTTC).toBe(totaux.totalTTC);

    // 2) Devis BROUILLON → ENVOYE → ACCEPTE
    expect(transitionDevisValide("BROUILLON", "ENVOYE")).toBe(true);
    await prisma.pieceVente.update({ where: { id: devis.id }, data: { statut: "ENVOYE" } });
    expect(transitionDevisValide("ENVOYE", "ACCEPTE")).toBe(true);
    const devisAccepte = await prisma.pieceVente.update({
      where: { id: devis.id }, data: { statut: "ACCEPTE" },
    });

    // 3) Transformation en commande
    expect(peutTransformerEnCommande(devisAccepte.type, devisAccepte.statut)).toBe(true);
    const commande = await creerPiece({
      type: "COMMANDE", statut: "CONFIRMEE", clientId: client.id, projetId: projet.id,
      creeParId: commercial, pieceSourceId: devis.id,
    });
    await prisma.pieceVente.update({ where: { id: devis.id }, data: { statut: "TRANSFORME" } });
    expect(commande.numero).toMatch(/^BCC-\d{4}-\d{4}$/);
    expect(commande.pieceSourceId).toBe(devis.id);

    // 4) Facturation de la commande
    expect(peutFacturer(commande.type, commande.statut)).toBe(true);
    const facture = await creerPiece({
      type: "FACTURE", statut: "EMISE", clientId: client.id, projetId: projet.id,
      creeParId: commercial, pieceSourceId: commande.id,
      dateEcheance: new Date(Date.now() + 30 * 86400000),
    });
    await prisma.pieceVente.update({ where: { id: commande.id }, data: { statut: "FACTUREE" } });
    expect(facture.numero).toMatch(/^FAC-\d{4}-\d{4}$/);
    expect(facture.totalTTC).toBe(totaux.totalTTC);

    // 5) Encaissement partiel puis solde — le statut se recalcule tout seul.
    const compte = await creerCompte();
    const moitie = Math.round(facture.totalTTC / 2);

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT");
      await tx.mouvement.create({
        data: {
          numero, sens: "ENTREE", montant: moitie, compteId: compte.id,
          nature: "ENCAISSEMENT_CLIENT", pieceVenteId: facture.id, projetId: projet.id,
          libelle: `Encaissement ${facture.numero}`, creeParId: commercial,
        },
      });
      await recalculerReglementFacture(tx, facture.id);
    });
    let apres = await prisma.pieceVente.findUniqueOrThrow({ where: { id: facture.id } });
    expect(apres.statut).toBe("PARTIELLE");

    const reste = facture.totalTTC - moitie;
    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT");
      await tx.mouvement.create({
        data: {
          numero, sens: "ENTREE", montant: reste, compteId: compte.id,
          nature: "ENCAISSEMENT_CLIENT", pieceVenteId: facture.id, projetId: projet.id,
          libelle: `Solde ${facture.numero}`, creeParId: commercial,
        },
      });
      await recalculerReglementFacture(tx, facture.id);
    });
    apres = await prisma.pieceVente.findUniqueOrThrow({ where: { id: facture.id } });
    expect(apres.statut).toBe("PAYEE");
    expect(await montantRegleFacture(facture.id)).toBe(facture.totalTTC);

    // Numeros tous distincts et uniques en base.
    const numeros = [devis.numero, commande.numero, facture.numero];
    expect(new Set(numeros).size).toBe(3);
  });

  it("recalcule PAYEE quand un avoir solde le reste à payer (anti-double-saisie)", async () => {
    const client = await creerClient();
    const facture = await creerPiece({
      type: "FACTURE", statut: "EMISE", clientId: client.id, creeParId: "usr-x",
    });
    expect(peutCreerAvoir(facture.type, facture.statut)).toBe(true);

    // Avoir imputé = reste à payer → la facture passe PAYEE sans aucun encaissement.
    await creerPiece({
      type: "AVOIR", statut: "EMIS", clientId: client.id, creeParId: "usr-x", pieceSourceId: facture.id,
    });
    const r = await prisma.$transaction((tx) => recalculerReglementFacture(tx, facture.id));
    expect(r?.statut).toBe("PAYEE");
    expect(await montantRegleFacture(facture.id)).toBe(facture.totalTTC);
  });
});
