/**
 * Moteur commercial : calcul des totaux, cycle de vie des pieces de vente,
 * libelles. Logique pure (pas d'acces base), donc testable et reutilisable
 * cote serveur comme cote client (apercu de total en direct dans un formulaire).
 *
 * Regle d'or des montants : tout est en francs CFA entiers. Les arrondis se
 * font a chaque etape avec Math.round, jamais en laissant trainer des
 * decimales : un total de facture doit tomber juste au franc.
 */

// ---------------------------------------------------------------------------
// Types de pieces
// ---------------------------------------------------------------------------

export const TYPES_PIECE_VENTE = [
  "DEVIS",
  "PROFORMA",
  "COMMANDE",
  "FACTURE",
  "FACTURE_ACOMPTE",
  "AVOIR",
] as const;
export type TypePieceVente = (typeof TYPES_PIECE_VENTE)[number];

export const LIBELLE_TYPE_PIECE: Record<TypePieceVente, string> = {
  DEVIS: "Devis",
  PROFORMA: "Facture proforma",
  COMMANDE: "Commande client",
  FACTURE: "Facture",
  FACTURE_ACOMPTE: "Facture d'acompte",
  AVOIR: "Avoir",
};

/** Code de sequence de numerotation associe a chaque type. */
export const SEQUENCE_PAR_TYPE: Record<TypePieceVente, string> = {
  DEVIS: "DEVIS",
  PROFORMA: "PROFORMA",
  COMMANDE: "COMMANDE_CLIENT",
  FACTURE: "FACTURE",
  FACTURE_ACOMPTE: "FACTURE_ACOMPTE",
  AVOIR: "AVOIR",
};

// ---------------------------------------------------------------------------
// Statuts, par famille de pieces
// ---------------------------------------------------------------------------

export const STATUTS_DEVIS = ["BROUILLON", "ENVOYE", "ACCEPTE", "REFUSE", "EXPIRE", "TRANSFORME"] as const;
export const STATUTS_COMMANDE = ["CONFIRMEE", "EN_COURS", "LIVREE", "FACTUREE", "ANNULEE"] as const;
export const STATUTS_FACTURE = ["BROUILLON", "EMISE", "PARTIELLE", "PAYEE", "EN_RETARD", "ANNULEE"] as const;
export const STATUTS_AVOIR = ["EMIS", "IMPUTE", "ANNULE"] as const;

export const LIBELLE_STATUT_VENTE: Record<string, string> = {
  BROUILLON: "Brouillon",
  ENVOYE: "Envoyé",
  ACCEPTE: "Accepté",
  REFUSE: "Refusé",
  EXPIRE: "Expiré",
  TRANSFORME: "Transformé",
  CONFIRMEE: "Confirmée",
  EN_COURS: "En cours",
  LIVREE: "Livrée",
  FACTUREE: "Facturée",
  ANNULEE: "Annulée",
  EMISE: "Émise",
  PARTIELLE: "Partiellement réglée",
  PAYEE: "Payée",
  EN_RETARD: "En retard",
  EMIS: "Émis",
  IMPUTE: "Imputé",
  ANNULE: "Annulé",
};

export function statutsAutorises(type: TypePieceVente): readonly string[] {
  switch (type) {
    case "DEVIS":
    case "PROFORMA":
      return STATUTS_DEVIS;
    case "COMMANDE":
      return STATUTS_COMMANDE;
    case "FACTURE":
    case "FACTURE_ACOMPTE":
      return STATUTS_FACTURE;
    case "AVOIR":
      return STATUTS_AVOIR;
  }
}

export function estFacture(type: string): boolean {
  return type === "FACTURE" || type === "FACTURE_ACOMPTE";
}

export function estDevis(type: string): boolean {
  return type === "DEVIS" || type === "PROFORMA";
}

// ---------------------------------------------------------------------------
// Calcul des totaux
// ---------------------------------------------------------------------------

export type LigneSaisie = {
  quantite: number;
  prixUnitaire: number;
  remisePct: number;
  tauxTva: number; // 0 en CGU
};

export type TotauxLigne = {
  brutHT: number;
  remise: number;
  totalHT: number;
  totalTva: number;
  totalTTC: number;
};

/**
 * Totaux d'une ligne. La remise s'applique en pourcentage sur le brut HT ;
 * la TVA sur le net de remise. Tout est arrondi au franc a chaque etape.
 */
export function calculerLigne(ligne: LigneSaisie, assujettiTva: boolean): TotauxLigne {
  const quantite = Math.max(0, ligne.quantite || 0);
  const pu = Math.max(0, Math.round(ligne.prixUnitaire || 0));
  const remisePct = Math.min(100, Math.max(0, ligne.remisePct || 0));

  const brutHT = Math.round(quantite * pu);
  const remise = Math.round((brutHT * remisePct) / 100);
  const totalHT = brutHT - remise;

  const taux = assujettiTva ? Math.max(0, ligne.tauxTva || 0) : 0;
  const totalTva = Math.round((totalHT * taux) / 100);

  return { brutHT, remise, totalHT, totalTva, totalTTC: totalHT + totalTva };
}

export type TotauxPiece = {
  totalBrutHT: number;
  totalRemise: number;
  totalHT: number;
  totalTva: number;
  totalTTC: number;
  /** TVA par taux, pour le pied de facture (ex. { "18": 54000 }). */
  tvaParTaux: Record<string, { base: number; montant: number }>;
};

/** Agrege les lignes. La somme des totaux de lignes evite toute derive d'arrondi. */
export function calculerPiece(lignes: LigneSaisie[], assujettiTva: boolean): TotauxPiece {
  const resultat: TotauxPiece = {
    totalBrutHT: 0,
    totalRemise: 0,
    totalHT: 0,
    totalTva: 0,
    totalTTC: 0,
    tvaParTaux: {},
  };

  for (const ligne of lignes) {
    const t = calculerLigne(ligne, assujettiTva);
    resultat.totalBrutHT += t.brutHT;
    resultat.totalRemise += t.remise;
    resultat.totalHT += t.totalHT;
    resultat.totalTva += t.totalTva;
    resultat.totalTTC += t.totalTTC;

    if (assujettiTva && t.totalTva > 0) {
      const cle = String(ligne.tauxTva);
      const entree = resultat.tvaParTaux[cle] ?? { base: 0, montant: 0 };
      entree.base += t.totalHT;
      entree.montant += t.totalTva;
      resultat.tvaParTaux[cle] = entree;
    }
  }

  return resultat;
}

// ---------------------------------------------------------------------------
// Reglement des factures
// ---------------------------------------------------------------------------

/**
 * Deduit le statut de reglement d'une facture a partir du total encaisse et de
 * l'echeance. C'est le cœur de la regle anti-double-saisie : le « regle » n'est
 * jamais saisi a la main, il se calcule depuis les mouvements de tresorerie.
 */
export function statutReglement(
  totalTTC: number,
  totalRegle: number,
  dateEcheance: Date | null,
  statutActuel: string,
  maintenant: Date = new Date(),
): { statut: string; resteAPayer: number } {
  if (statutActuel === "ANNULEE" || statutActuel === "BROUILLON") {
    return { statut: statutActuel, resteAPayer: totalTTC - totalRegle };
  }
  const reste = totalTTC - totalRegle;
  if (reste <= 0) return { statut: "PAYEE", resteAPayer: 0 };
  if (totalRegle > 0) return { statut: "PARTIELLE", resteAPayer: reste };
  if (dateEcheance && dateEcheance < maintenant) return { statut: "EN_RETARD", resteAPayer: reste };
  return { statut: "EMISE", resteAPayer: reste };
}

/** Jours de retard d'une facture non soldee (0 si a jour ou payee). */
export function joursDeRetard(dateEcheance: Date | null, resteAPayer: number, maintenant = new Date()): number {
  if (!dateEcheance || resteAPayer <= 0) return 0;
  const diff = maintenant.getTime() - dateEcheance.getTime();
  return diff > 0 ? Math.floor(diff / 86400000) : 0;
}

// ---------------------------------------------------------------------------
// Transitions de cycle de vie autorisees
// ---------------------------------------------------------------------------

/** Un devis/proforma peut-il etre transforme en commande ? */
export function peutTransformerEnCommande(type: string, statut: string): boolean {
  return estDevis(type) && statut === "ACCEPTE";
}

/** Une commande peut-elle etre facturee ? */
export function peutFacturer(type: string, statut: string): boolean {
  return type === "COMMANDE" && ["CONFIRMEE", "EN_COURS", "LIVREE"].includes(statut);
}

/** Une facture peut-elle recevoir un avoir ? */
export function peutCreerAvoir(type: string, statut: string): boolean {
  return estFacture(type) && ["EMISE", "PARTIELLE", "PAYEE", "EN_RETARD"].includes(statut);
}

/** Transitions de statut valides pour un devis (hors transformation). */
export function transitionDevisValide(courant: string, cible: string): boolean {
  const permis: Record<string, string[]> = {
    BROUILLON: ["ENVOYE", "ACCEPTE", "REFUSE"],
    ENVOYE: ["ACCEPTE", "REFUSE", "EXPIRE", "BROUILLON"],
    REFUSE: ["ENVOYE", "BROUILLON"],
    EXPIRE: ["ENVOYE", "BROUILLON"],
    ACCEPTE: ["REFUSE"],
    TRANSFORME: [],
  };
  return (permis[courant] ?? []).includes(cible);
}
