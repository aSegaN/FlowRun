import { describe, it, expect } from "vitest";
import {
  peutCommander, peutReceptionner, peutFacturerAchat, transitionDemandeValide,
  statutPaiementFournisseur, statutsAutorisesAchat, estFactureFournisseur,
} from "@/lib/achats";

describe("cycle de vie des achats", () => {
  it("ne commande qu'une demande approuvee", () => {
    expect(peutCommander("DEMANDE_ACHAT", "APPROUVEE")).toBe(true);
    expect(peutCommander("DEMANDE_ACHAT", "SOUMISE")).toBe(false);
    expect(peutCommander("COMMANDE_FOURNISSEUR", "APPROUVEE")).toBe(false);
  });

  it("ne receptionne qu'une commande envoyee ou confirmee", () => {
    expect(peutReceptionner("COMMANDE_FOURNISSEUR", "CONFIRMEE")).toBe(true);
    expect(peutReceptionner("COMMANDE_FOURNISSEUR", "ENVOYEE")).toBe(true);
    expect(peutReceptionner("COMMANDE_FOURNISSEUR", "FACTUREE")).toBe(false);
  });

  it("ne facture qu'une commande confirmee ou receptionnee", () => {
    expect(peutFacturerAchat("COMMANDE_FOURNISSEUR", "RECEPTIONNEE")).toBe(true);
    expect(peutFacturerAchat("COMMANDE_FOURNISSEUR", "CONFIRMEE")).toBe(true);
    expect(peutFacturerAchat("COMMANDE_FOURNISSEUR", "ANNULEE")).toBe(false);
    expect(peutFacturerAchat("DEMANDE_ACHAT", "APPROUVEE")).toBe(false);
  });

  it("controle les transitions d'une demande d'achat", () => {
    expect(transitionDemandeValide("BROUILLON", "SOUMISE")).toBe(true);
    expect(transitionDemandeValide("SOUMISE", "APPROUVEE")).toBe(true);
    expect(transitionDemandeValide("SOUMISE", "REFUSEE")).toBe(true);
    expect(transitionDemandeValide("TRANSFORMEE", "BROUILLON")).toBe(false);
    expect(transitionDemandeValide("APPROUVEE", "SOUMISE")).toBe(false);
  });

  it("donne des statuts coherents par type", () => {
    expect(statutsAutorisesAchat("DEMANDE_ACHAT")).toContain("APPROUVEE");
    expect(statutsAutorisesAchat("COMMANDE_FOURNISSEUR")).toContain("RECEPTIONNEE");
    expect(statutsAutorisesAchat("FACTURE_FOURNISSEUR")).toContain("PAYEE");
  });

  it("reconnait une facture fournisseur", () => {
    expect(estFactureFournisseur("FACTURE_FOURNISSEUR")).toBe(true);
    expect(estFactureFournisseur("COMMANDE_FOURNISSEUR")).toBe(false);
  });
});

describe("statut de paiement fournisseur", () => {
  it("passe a PAYEE quand tout est regle", () => {
    expect(statutPaiementFournisseur(1_200_000, 1_200_000, "A_PAYER")).toEqual({
      statut: "PAYEE",
      resteAPayer: 0,
    });
  });

  it("passe a PARTIELLE sur un paiement incomplet", () => {
    const r = statutPaiementFournisseur(1_200_000, 500_000, "A_PAYER");
    expect(r.statut).toBe("PARTIELLE");
    expect(r.resteAPayer).toBe(700_000);
  });

  it("reste A_PAYER si rien n'est paye", () => {
    expect(statutPaiementFournisseur(1_200_000, 0, "A_PAYER").statut).toBe("A_PAYER");
  });

  it("ne descend pas sous zero en cas de trop-paye", () => {
    const r = statutPaiementFournisseur(1_000_000, 1_000_050, "PARTIELLE");
    expect(r.statut).toBe("PAYEE");
    expect(r.resteAPayer).toBe(0);
  });

  it("laisse une facture annulee intacte", () => {
    expect(statutPaiementFournisseur(1_000_000, 0, "ANNULEE").statut).toBe("ANNULEE");
  });
});
