import { describe, it, expect, beforeAll } from "vitest";
import { prisma, preparerBaseTest, creerFournisseur, creerProjet, creerCompte, sessionFactice } from "./support";
import { attribuerNumero } from "@/lib/numerotation";
import { calculerPiece } from "@/lib/ventes";
import {
  SEQUENCE_PAR_TYPE_ACHAT, peutCommander, peutReceptionner, peutFacturerAchat,
} from "@/lib/achats";
import { controleSeparationDesTaches } from "@/lib/autorisation";
import { recalculerPaiementFacture, montantPayeFacture } from "@/lib/paiement-achat";

/**
 * Chaîne 2 — Demande d'achat → approbation → commande fournisseur → réception
 * → facture fournisseur → règlement. Test d'intégration sur base isolee.
 *
 * Point de contrôle fort (AUD-001) : l'approbateur doit être différent du
 * demandeur. On le vérifie ici en situation.
 */

const LIGNES = [{ quantite: 100, prixUnitaire: 3_000, remisePct: 0, tauxTva: 0 }];

async function creerPieceAchat(opts: {
  type: "DEMANDE_ACHAT" | "COMMANDE_FOURNISSEUR" | "FACTURE_FOURNISSEUR";
  statut: string;
  fournisseurId?: string | null;
  projetId?: string | null;
  creeParId: string;
  pieceSourceId?: string | null;
  dateEcheance?: Date | null;
}) {
  const totaux = calculerPiece(LIGNES, false);
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, SEQUENCE_PAR_TYPE_ACHAT[opts.type]);
    return tx.pieceAchat.create({
      data: {
        numero,
        type: opts.type,
        statut: opts.statut,
        fournisseurId: opts.fournisseurId ?? null,
        projetId: opts.projetId ?? null,
        pieceSourceId: opts.pieceSourceId ?? null,
        creeParId: opts.creeParId,
        dateEcheance: opts.dateEcheance ?? null,
        totalHT: totaux.totalHT,
        totalTva: totaux.totalTva,
        totalTTC: totaux.totalTTC,
      },
    });
  });
}

beforeAll(preparerBaseTest);

describe("chaîne achats : demande → approbation → commande → facture → règlement", () => {
  it("refuse l'approbation par le demandeur lui-même et l'autorise à un tiers (AUD-001)", async () => {
    const demandeur = sessionFactice({ id: "usr-demandeur" });
    const approbateur = sessionFactice({ id: "usr-approbateur" });

    // Créateur = validateur → refusé.
    const memePersonne = controleSeparationDesTaches(demandeur, demandeur.id);
    expect(memePersonne.conforme).toBe(false);
    expect(memePersonne.message).toMatch(/même|autre|séparation|different|différ/i);

    // Approbateur distinct → conforme.
    expect(controleSeparationDesTaches(approbateur, demandeur.id).conforme).toBe(true);
  });

  it("déroule la chaîne complète avec filiation, réception et paiement", async () => {
    const fournisseur = await creerFournisseur();
    const projet = await creerProjet();
    const demandeurId = "usr-demandeur";

    // 1) Demande d'achat soumise.
    const demande = await creerPieceAchat({
      type: "DEMANDE_ACHAT", statut: "SOUMISE", projetId: projet.id, creeParId: demandeurId,
    });
    expect(demande.numero).toMatch(/^DA-\d{4}-\d{4}$/);

    // 2) Approbation par un approbateur distinct (séparation respectée).
    const approbateur = sessionFactice({ id: "usr-approbateur" });
    const separation = controleSeparationDesTaches(approbateur, demande.creeParId);
    expect(separation.conforme).toBe(true);
    const demandeApprouvee = await prisma.pieceAchat.update({
      where: { id: demande.id },
      data: { statut: "APPROUVEE", approuveParId: approbateur.id, approuveLe: new Date() },
    });

    // 3) Commande fournisseur depuis la demande approuvée.
    expect(peutCommander(demandeApprouvee.type, demandeApprouvee.statut)).toBe(true);
    const commande = await creerPieceAchat({
      type: "COMMANDE_FOURNISSEUR", statut: "CONFIRMEE", fournisseurId: fournisseur.id,
      projetId: projet.id, creeParId: approbateur.id, pieceSourceId: demande.id,
    });
    await prisma.pieceAchat.update({ where: { id: demande.id }, data: { statut: "TRANSFORMEE" } });
    expect(commande.numero).toMatch(/^BCF-\d{4}-\d{4}$/);
    expect(commande.pieceSourceId).toBe(demande.id);

    // 4) Réception.
    expect(peutReceptionner(commande.type, commande.statut)).toBe(true);
    const commandeRecue = await prisma.pieceAchat.update({
      where: { id: commande.id }, data: { statut: "RECEPTIONNEE", dateReception: new Date() },
    });

    // 5) Facture fournisseur.
    expect(peutFacturerAchat(commandeRecue.type, commandeRecue.statut)).toBe(true);
    const facture = await creerPieceAchat({
      type: "FACTURE_FOURNISSEUR", statut: "A_PAYER", fournisseurId: fournisseur.id,
      projetId: projet.id, creeParId: approbateur.id, pieceSourceId: commande.id,
      dateEcheance: new Date(Date.now() + 30 * 86400000),
    });
    await prisma.pieceAchat.update({ where: { id: commande.id }, data: { statut: "FACTUREE" } });

    // 6) Règlement (décaissement) — le statut « payé » se recalcule des mouvements.
    const compte = await creerCompte();
    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT");
      await tx.mouvement.create({
        data: {
          numero, sens: "SORTIE", montant: facture.totalTTC, compteId: compte.id,
          nature: "PAIEMENT_FOURNISSEUR", pieceAchatId: facture.id, projetId: projet.id,
          libelle: `Paiement ${facture.numero}`, creeParId: approbateur.id,
        },
      });
      await recalculerPaiementFacture(tx, facture.id);
    });

    const factureApres = await prisma.pieceAchat.findUniqueOrThrow({ where: { id: facture.id } });
    expect(factureApres.statut).toBe("PAYEE");
    expect(await montantPayeFacture(facture.id)).toBe(facture.totalTTC);
  });
});
