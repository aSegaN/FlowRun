/**
 * Moteur opérations (phase 3) : statuts, libellés, cycle de vie des activités,
 * ordres de travail et PV de réception. Logique pure, testable.
 */

// ---------------------------------------------------------------------------
// Activités et jalons
// ---------------------------------------------------------------------------

export const TYPES_ACTIVITE = ["TACHE", "JALON"] as const;
export const LIBELLE_TYPE_ACTIVITE: Record<string, string> = { TACHE: "Tâche", JALON: "Jalon" };

export const STATUTS_ACTIVITE = ["A_FAIRE", "EN_COURS", "FAIT", "BLOQUE"] as const;
export const LIBELLE_STATUT_ACTIVITE: Record<string, string> = {
  A_FAIRE: "À faire",
  EN_COURS: "En cours",
  FAIT: "Fait",
  BLOQUE: "Bloqué",
};

/** Avancement implicite d'une activité selon son statut (si non saisi). */
export function avancementParStatut(statut: string, avancementSaisi: number): number {
  if (statut === "FAIT") return 100;
  if (statut === "A_FAIRE") return 0;
  return Math.min(99, Math.max(0, avancementSaisi));
}

/**
 * Avancement d'un projet déduit de ses activités : moyenne pondérée simple des
 * avancements. Renvoie null s'il n'y a aucune activité (on garde alors la
 * valeur saisie à la main sur le projet).
 */
export function avancementProjet(activites: { avancement: number; statut: string }[]): number | null {
  if (activites.length === 0) return null;
  const somme = activites.reduce((s, a) => s + avancementParStatut(a.statut, a.avancement), 0);
  return Math.round(somme / activites.length);
}

// ---------------------------------------------------------------------------
// Ordres de travail
// ---------------------------------------------------------------------------

export const STATUTS_OT = ["PLANIFIE", "EN_COURS", "REALISE", "CLOTURE", "ANNULE"] as const;
export const LIBELLE_STATUT_OT: Record<string, string> = {
  PLANIFIE: "Planifié",
  EN_COURS: "En cours",
  REALISE: "Réalisé",
  CLOTURE: "Clôturé",
  ANNULE: "Annulé",
};

/** Types d'activites consignables sur un ordre de travail (tous types confondus). */
export const TYPES_ACTIVITE_INTERVENTION = [
  "INSTALLATION",
  "MAINTENANCE",
  "DEPANNAGE",
  "MISE_EN_SERVICE",
  "MESURE",
  "DEPLACEMENT",
  "REUNION",
  "AUTRE",
] as const;
export const LIBELLE_TYPE_ACTIVITE_INTERVENTION: Record<string, string> = {
  INSTALLATION: "Installation / pose",
  MAINTENANCE: "Maintenance préventive",
  DEPANNAGE: "Dépannage / curatif",
  MISE_EN_SERVICE: "Mise en service / essais",
  MESURE: "Mesures / contrôles",
  DEPLACEMENT: "Déplacement / logistique",
  REUNION: "Réunion / coordination",
  AUTRE: "Autre",
};

export function transitionOtValide(courant: string, cible: string): boolean {
  const permis: Record<string, string[]> = {
    PLANIFIE: ["EN_COURS", "ANNULE"],
    EN_COURS: ["REALISE", "ANNULE"],
    REALISE: ["CLOTURE", "EN_COURS"],
    CLOTURE: [],
    ANNULE: [],
  };
  return (permis[courant] ?? []).includes(cible);
}

/** Le rapport d'intervention est requis pour passer un OT à « Réalisé ». */
export function exigeRapport(cible: string): boolean {
  return cible === "REALISE";
}

// ---------------------------------------------------------------------------
// PV de réception
// ---------------------------------------------------------------------------

export const STATUTS_PV = ["BROUILLON", "EMIS", "SIGNE", "RESERVE"] as const;
export const LIBELLE_STATUT_PV: Record<string, string> = {
  BROUILLON: "Brouillon",
  EMIS: "Émis",
  SIGNE: "Signé",
  RESERVE: "Signé avec réserves",
};

export const AVIS_RECEPTION = ["ACCEPTE", "ACCEPTE_RESERVE", "REFUSE"] as const;
export const LIBELLE_AVIS: Record<string, string> = {
  ACCEPTE: "Accepté",
  ACCEPTE_RESERVE: "Accepté avec réserve",
  REFUSE: "Refusé",
};

export const GRAVITES_RESERVE = ["MINEURE", "MAJEURE"] as const;
export const LIBELLE_GRAVITE: Record<string, string> = { MINEURE: "Mineure", MAJEURE: "Majeure" };

/**
 * Statut d'un PV déduit des avis par site et des réserves ouvertes.
 *  - au moins une réserve ouverte, ou un avis « avec réserve » → RESERVE
 *  - tous acceptés sans réserve → SIGNE
 */
export function statutPvSigne(
  avis: string[],
  reservesOuvertes: number,
): "SIGNE" | "RESERVE" {
  const avecReserve = reservesOuvertes > 0 || avis.some((a) => a === "ACCEPTE_RESERVE" || a === "REFUSE");
  return avecReserve ? "RESERVE" : "SIGNE";
}

/**
 * Statut du site dans le projet déduit de son avis de réception.
 * Alimente ProjetSite.statut (RECEPTIONNE | RESERVE).
 */
export function statutProjetSiteDepuisAvis(avis: string): "RECEPTIONNE" | "RESERVE" {
  return avis === "ACCEPTE" ? "RECEPTIONNE" : "RESERVE";
}

export function peutSignerPv(statut: string): boolean {
  return statut === "BROUILLON" || statut === "EMIS";
}
