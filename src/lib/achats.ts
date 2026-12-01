/**
 * Moteur achats : types de pieces fournisseurs, statuts, cycle de vie.
 * Logique pure, testable. Les calculs de montants reutilisent `calculerLigne`
 * et `calculerPiece` de src/lib/ventes.ts (meme regle d'arrondi au franc).
 */

export const TYPES_PIECE_ACHAT = ["DEMANDE_ACHAT", "COMMANDE_FOURNISSEUR", "FACTURE_FOURNISSEUR"] as const;
export type TypePieceAchat = (typeof TYPES_PIECE_ACHAT)[number];

export const LIBELLE_TYPE_ACHAT: Record<TypePieceAchat, string> = {
  DEMANDE_ACHAT: "Demande d'achat",
  COMMANDE_FOURNISSEUR: "Commande fournisseur",
  FACTURE_FOURNISSEUR: "Facture fournisseur",
};

export const SEQUENCE_PAR_TYPE_ACHAT: Record<TypePieceAchat, string> = {
  DEMANDE_ACHAT: "DEMANDE_ACHAT",
  COMMANDE_FOURNISSEUR: "COMMANDE_FOURNISSEUR",
  FACTURE_FOURNISSEUR: "FACTURE_FOURNISSEUR",
};

export const STATUTS_DEMANDE = ["BROUILLON", "SOUMISE", "APPROUVEE", "REFUSEE", "TRANSFORMEE"] as const;
export const STATUTS_COMMANDE_F = ["ENVOYEE", "CONFIRMEE", "RECEPTIONNEE", "FACTUREE", "ANNULEE"] as const;
export const STATUTS_FACTURE_F = ["A_PAYER", "PARTIELLE", "PAYEE", "ANNULEE"] as const;

export const LIBELLE_STATUT_ACHAT: Record<string, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "À approuver",
  APPROUVEE: "Approuvée",
  REFUSEE: "Refusée",
  TRANSFORMEE: "Transformée",
  ENVOYEE: "Envoyée",
  CONFIRMEE: "Confirmée",
  RECEPTIONNEE: "Réceptionnée",
  FACTUREE: "Facturée",
  ANNULEE: "Annulée",
  A_PAYER: "À payer",
  PARTIELLE: "Partiellement payée",
  PAYEE: "Payée",
};

export function statutsAutorisesAchat(type: TypePieceAchat): readonly string[] {
  switch (type) {
    case "DEMANDE_ACHAT":
      return STATUTS_DEMANDE;
    case "COMMANDE_FOURNISSEUR":
      return STATUTS_COMMANDE_F;
    case "FACTURE_FOURNISSEUR":
      return STATUTS_FACTURE_F;
  }
}

export function estFactureFournisseur(type: string): boolean {
  return type === "FACTURE_FOURNISSEUR";
}

// ---------------------------------------------------------------------------
// Transitions du cycle de vie
// ---------------------------------------------------------------------------

/** Une demande peut-elle etre transformee en commande fournisseur ? */
export function peutCommander(type: string, statut: string): boolean {
  return type === "DEMANDE_ACHAT" && statut === "APPROUVEE";
}

/** Une commande peut-elle etre receptionnee ? */
export function peutReceptionner(type: string, statut: string): boolean {
  return type === "COMMANDE_FOURNISSEUR" && ["ENVOYEE", "CONFIRMEE"].includes(statut);
}

/** Une commande peut-elle etre facturee (facture fournisseur) ? */
export function peutFacturerAchat(type: string, statut: string): boolean {
  return type === "COMMANDE_FOURNISSEUR" && ["CONFIRMEE", "RECEPTIONNEE"].includes(statut);
}

/** Transitions de statut d'une demande d'achat. */
export function transitionDemandeValide(courant: string, cible: string): boolean {
  const permis: Record<string, string[]> = {
    BROUILLON: ["SOUMISE"],
    SOUMISE: ["APPROUVEE", "REFUSEE", "BROUILLON"],
    REFUSEE: ["BROUILLON", "SOUMISE"],
    APPROUVEE: ["REFUSEE"],
    TRANSFORMEE: [],
  };
  return (permis[courant] ?? []).includes(cible);
}

// ---------------------------------------------------------------------------
// Statut de paiement d'une facture fournisseur (symetrique du reglement vente)
// ---------------------------------------------------------------------------

export function statutPaiementFournisseur(
  totalTTC: number,
  totalPaye: number,
  statutActuel: string,
): { statut: string; resteAPayer: number } {
  if (statutActuel === "ANNULEE") return { statut: "ANNULEE", resteAPayer: 0 };
  const reste = totalTTC - totalPaye;
  if (reste <= 0) return { statut: "PAYEE", resteAPayer: 0 };
  if (totalPaye > 0) return { statut: "PARTIELLE", resteAPayer: reste };
  return { statut: "A_PAYER", resteAPayer: reste };
}
