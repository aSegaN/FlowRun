import { describe, it, expect } from "vitest";
import {
  calculerLigne,
  calculerPiece,
  statutReglement,
  joursDeRetard,
  peutTransformerEnCommande,
  peutFacturer,
  peutCreerAvoir,
  transitionDevisValide,
  statutsAutorises,
  estFacture,
  estDevis,
  type LigneSaisie,
} from "@/lib/ventes";

describe("calcul d'une ligne", () => {
  it("multiplie quantite par prix, sans TVA en regime CGU", () => {
    const t = calculerLigne({ quantite: 3, prixUnitaire: 185000, remisePct: 0, tauxTva: 18 }, false);
    expect(t.brutHT).toBe(555000);
    expect(t.totalHT).toBe(555000);
    expect(t.totalTva).toBe(0); // CGU : la TVA ne s'applique pas, meme si un taux est saisi
    expect(t.totalTTC).toBe(555000);
  });

  it("applique la TVA en regime reel", () => {
    const t = calculerLigne({ quantite: 1, prixUnitaire: 1000000, remisePct: 0, tauxTva: 18 }, true);
    expect(t.totalHT).toBe(1000000);
    expect(t.totalTva).toBe(180000);
    expect(t.totalTTC).toBe(1180000);
  });

  it("applique la remise sur le brut, la TVA sur le net", () => {
    const t = calculerLigne({ quantite: 10, prixUnitaire: 100000, remisePct: 10, tauxTva: 18 }, true);
    expect(t.brutHT).toBe(1000000);
    expect(t.remise).toBe(100000);
    expect(t.totalHT).toBe(900000);
    expect(t.totalTva).toBe(162000); // 18 % de 900 000, pas de 1 000 000
    expect(t.totalTTC).toBe(1062000);
  });

  it("arrondit au franc, sans decimale residuelle", () => {
    // 7 x 1 333 = 9 331 ; TVA 18 % = 1 679,58 -> 1 680
    const t = calculerLigne({ quantite: 7, prixUnitaire: 1333, remisePct: 0, tauxTva: 18 }, true);
    expect(Number.isInteger(t.totalTva)).toBe(true);
    expect(t.totalTva).toBe(1680);
    expect(t.totalTTC).toBe(9331 + 1680);
  });

  it("borne la remise a 100 % et refuse les negatifs", () => {
    const sur = calculerLigne({ quantite: 1, prixUnitaire: 100000, remisePct: 150, tauxTva: 0 }, false);
    expect(sur.totalHT).toBe(0);
    const neg = calculerLigne({ quantite: -5, prixUnitaire: 100000, remisePct: 0, tauxTva: 0 }, false);
    expect(neg.totalHT).toBe(0);
  });
});

describe("calcul d'une piece complete", () => {
  const lignes: LigneSaisie[] = [
    { quantite: 2, prixUnitaire: 185000, remisePct: 0, tauxTva: 18 },
    { quantite: 1, prixUnitaire: 8500000, remisePct: 5, tauxTva: 18 },
    { quantite: 50, prixUnitaire: 18500, remisePct: 0, tauxTva: 18 },
  ];

  it("somme les lignes sans derive d'arrondi (regime reel)", () => {
    const p = calculerPiece(lignes, true);
    // brut : 370 000 + 8 500 000 + 925 000 = 9 795 000
    expect(p.totalBrutHT).toBe(9_795_000);
    // remise : 5 % de 8 500 000 = 425 000
    expect(p.totalRemise).toBe(425_000);
    expect(p.totalHT).toBe(9_370_000);
    expect(p.totalTva).toBe(Math.round(9_370_000 * 0.18));
    expect(p.totalTTC).toBe(p.totalHT + p.totalTva);
  });

  it("ne porte aucune TVA en regime CGU", () => {
    const p = calculerPiece(lignes, false);
    expect(p.totalTva).toBe(0);
    expect(p.totalTTC).toBe(p.totalHT);
    expect(Object.keys(p.tvaParTaux)).toHaveLength(0);
  });

  it("ventile la TVA par taux pour le pied de facture", () => {
    const mixte: LigneSaisie[] = [
      { quantite: 1, prixUnitaire: 1000000, remisePct: 0, tauxTva: 18 },
      { quantite: 1, prixUnitaire: 500000, remisePct: 0, tauxTva: 10 },
    ];
    const p = calculerPiece(mixte, true);
    expect(p.tvaParTaux["18"]).toEqual({ base: 1000000, montant: 180000 });
    expect(p.tvaParTaux["10"]).toEqual({ base: 500000, montant: 50000 });
    expect(p.totalTva).toBe(230000);
  });

  it("gere une piece vide", () => {
    const p = calculerPiece([], true);
    expect(p.totalTTC).toBe(0);
    expect(p.totalHT).toBe(0);
  });
});

describe("statut de reglement d'une facture", () => {
  const demain = new Date(Date.now() + 86400000);
  const hier = new Date(Date.now() - 86400000);

  it("passe a PAYEE quand le total est encaisse", () => {
    const r = statutReglement(1180000, 1180000, demain, "EMISE");
    expect(r.statut).toBe("PAYEE");
    expect(r.resteAPayer).toBe(0);
  });

  it("passe a PARTIELLE sur un encaissement incomplet", () => {
    const r = statutReglement(1180000, 500000, demain, "EMISE");
    expect(r.statut).toBe("PARTIELLE");
    expect(r.resteAPayer).toBe(680000);
  });

  it("passe a EN_RETARD si l'echeance est depassee et rien n'est regle", () => {
    const r = statutReglement(1180000, 0, hier, "EMISE");
    expect(r.statut).toBe("EN_RETARD");
  });

  it("reste EMISE si rien n'est regle mais l'echeance n'est pas atteinte", () => {
    const r = statutReglement(1180000, 0, demain, "EMISE");
    expect(r.statut).toBe("EMISE");
  });

  it("tient compte d'un leger trop-percu sans passer en negatif", () => {
    const r = statutReglement(1000000, 1000050, demain, "PARTIELLE");
    expect(r.statut).toBe("PAYEE");
    expect(r.resteAPayer).toBe(0);
  });

  it("ne touche ni un brouillon ni une facture annulee", () => {
    expect(statutReglement(1000000, 0, hier, "BROUILLON").statut).toBe("BROUILLON");
    expect(statutReglement(1000000, 0, hier, "ANNULEE").statut).toBe("ANNULEE");
  });

  it("calcule les jours de retard", () => {
    const ilYa10Jours = new Date(Date.now() - 10 * 86400000);
    expect(joursDeRetard(ilYa10Jours, 500000)).toBe(10);
    expect(joursDeRetard(ilYa10Jours, 0)).toBe(0); // soldee : pas de retard
    expect(joursDeRetard(demain, 500000)).toBe(0); // pas encore echue
  });
});

describe("transitions du cycle de vie", () => {
  it("n'autorise la transformation en commande que depuis un devis accepte", () => {
    expect(peutTransformerEnCommande("DEVIS", "ACCEPTE")).toBe(true);
    expect(peutTransformerEnCommande("PROFORMA", "ACCEPTE")).toBe(true);
    expect(peutTransformerEnCommande("DEVIS", "ENVOYE")).toBe(false);
    expect(peutTransformerEnCommande("FACTURE", "ACCEPTE")).toBe(false);
  });

  it("n'autorise la facturation que depuis une commande active", () => {
    expect(peutFacturer("COMMANDE", "CONFIRMEE")).toBe(true);
    expect(peutFacturer("COMMANDE", "LIVREE")).toBe(true);
    expect(peutFacturer("COMMANDE", "ANNULEE")).toBe(false);
    expect(peutFacturer("DEVIS", "ACCEPTE")).toBe(false);
  });

  it("n'autorise un avoir que sur une facture emise", () => {
    expect(peutCreerAvoir("FACTURE", "EMISE")).toBe(true);
    expect(peutCreerAvoir("FACTURE", "PAYEE")).toBe(true);
    expect(peutCreerAvoir("FACTURE", "BROUILLON")).toBe(false);
    expect(peutCreerAvoir("DEVIS", "ACCEPTE")).toBe(false);
  });

  it("controle les transitions de statut d'un devis", () => {
    expect(transitionDevisValide("BROUILLON", "ENVOYE")).toBe(true);
    expect(transitionDevisValide("ENVOYE", "ACCEPTE")).toBe(true);
    expect(transitionDevisValide("TRANSFORME", "BROUILLON")).toBe(false);
    expect(transitionDevisValide("ACCEPTE", "ENVOYE")).toBe(false);
  });

  it("donne des statuts coherents par type de piece", () => {
    expect(statutsAutorises("DEVIS")).toContain("ACCEPTE");
    expect(statutsAutorises("FACTURE")).toContain("PAYEE");
    expect(statutsAutorises("COMMANDE")).toContain("FACTUREE");
    expect(statutsAutorises("AVOIR")).toContain("IMPUTE");
  });

  it("classe correctement devis et factures", () => {
    expect(estDevis("DEVIS")).toBe(true);
    expect(estDevis("PROFORMA")).toBe(true);
    expect(estFacture("FACTURE")).toBe(true);
    expect(estFacture("FACTURE_ACOMPTE")).toBe(true);
    expect(estFacture("DEVIS")).toBe(false);
  });
});
