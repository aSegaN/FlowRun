/** Moteur stocks : types de mouvement, signe des quantités, valorisation, alertes. */

export const TYPES_MOUVEMENT_STOCK = ["ENTREE", "SORTIE", "TRANSFERT", "AJUSTEMENT"] as const;
export const LIBELLE_TYPE_MOUVEMENT_STOCK: Record<string, string> = {
  ENTREE: "Entrée",
  SORTIE: "Sortie",
  TRANSFERT: "Transfert",
  AJUSTEMENT: "Ajustement",
};

export const CATEGORIES_ARTICLE = ["CONSOMMABLE", "PIECE", "OUTILLAGE", "EPI", "CARBURANT", "AUTRE"] as const;
export const LIBELLE_CATEGORIE_ARTICLE: Record<string, string> = {
  CONSOMMABLE: "Consommable",
  PIECE: "Pièce détachée",
  OUTILLAGE: "Outillage",
  EPI: "EPI",
  CARBURANT: "Carburant",
  AUTRE: "Autre",
};

export const TYPES_MAGASIN = ["DEPOT", "VEHICULE", "CHANTIER"] as const;
export const LIBELLE_TYPE_MAGASIN: Record<string, string> = {
  DEPOT: "Dépôt",
  VEHICULE: "Véhicule",
  CHANTIER: "Chantier",
};

/**
 * Effet d'un mouvement sur le stock du magasin source (quantité signée).
 * Une ENTREE ajoute, une SORTIE et un TRANSFERT retirent du magasin source,
 * un AJUSTEMENT applique la quantité telle quelle (peut être négative).
 */
export function effetSurSource(type: string, quantite: number): number {
  switch (type) {
    case "ENTREE":
      return Math.abs(quantite);
    case "SORTIE":
    case "TRANSFERT":
      return -Math.abs(quantite);
    case "AJUSTEMENT":
      return quantite;
    default:
      return 0;
  }
}

/** Un transfert ajoute au magasin destination. */
export function effetSurDestination(type: string, quantite: number): number {
  return type === "TRANSFERT" ? Math.abs(quantite) : 0;
}

/** Valorisation d'une quantité en stock au prix moyen (XOF). */
export function valoriser(quantite: number, prixMoyen: number): number {
  return Math.round(Math.max(0, quantite) * Math.max(0, prixMoyen));
}

/** Une ligne de stock est-elle sous le seuil d'alerte ? */
export function sousLeSeuil(stock: number, stockMini: number): boolean {
  return stockMini > 0 && stock <= stockMini;
}

/**
 * Nouveau prix moyen pondéré après une entrée.
 * PMP = (stockActuel×pmpActuel + qtéEntrée×prixEntrée) / (stockActuel + qtéEntrée)
 */
export function prixMoyenPondere(
  stockActuel: number,
  pmpActuel: number,
  quantiteEntree: number,
  prixEntree: number,
): number {
  const q = Math.abs(quantiteEntree);
  if (q <= 0) return pmpActuel;
  const base = Math.max(0, stockActuel);
  const total = base + q;
  if (total <= 0) return prixEntree;
  return Math.round((base * pmpActuel + q * prixEntree) / total);
}
