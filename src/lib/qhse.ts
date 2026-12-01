/** Moteur QHSE : natures, gravités, criticité des risques, statuts. */

export const NATURES_INCIDENT = ["ACCIDENT", "PRESQU_ACCIDENT", "SITUATION_DANGEREUSE", "NON_CONFORMITE"] as const;
export const LIBELLE_NATURE_INCIDENT: Record<string, string> = {
  ACCIDENT: "Accident",
  PRESQU_ACCIDENT: "Presqu'accident",
  SITUATION_DANGEREUSE: "Situation dangereuse",
  NON_CONFORMITE: "Non-conformité",
};

export const GRAVITES_INCIDENT = ["MINEURE", "MODEREE", "GRAVE", "CRITIQUE"] as const;
export const LIBELLE_GRAVITE_INCIDENT: Record<string, string> = {
  MINEURE: "Mineure",
  MODEREE: "Modérée",
  GRAVE: "Grave",
  CRITIQUE: "Critique",
};

export const STATUTS_INCIDENT = ["DECLARE", "EN_ANALYSE", "TRAITE", "CLOTURE"] as const;
export const LIBELLE_STATUT_INCIDENT: Record<string, string> = {
  DECLARE: "Déclaré",
  EN_ANALYSE: "En analyse",
  TRAITE: "Traité",
  CLOTURE: "Clôturé",
};

export const CATEGORIES_RISQUE = ["SECURITE", "SANTE", "ENVIRONNEMENT", "QUALITE", "AUTRE"] as const;
export const LIBELLE_CATEGORIE_RISQUE: Record<string, string> = {
  SECURITE: "Sécurité",
  SANTE: "Santé",
  ENVIRONNEMENT: "Environnement",
  QUALITE: "Qualité",
  AUTRE: "Autre",
};

export const STATUTS_RISQUE = ["IDENTIFIE", "MAITRISE", "SURVEILLE", "CLOTURE"] as const;
export const LIBELLE_STATUT_RISQUE: Record<string, string> = {
  IDENTIFIE: "Identifié",
  MAITRISE: "Maîtrisé",
  SURVEILLE: "Sous surveillance",
  CLOTURE: "Clôturé",
};

/** Criticité = probabilité × gravité (échelle 1-5 chacune → 1-25). */
export function criticite(probabilite: number, gravite: number): number {
  const p = Math.min(5, Math.max(1, Math.round(probabilite)));
  const g = Math.min(5, Math.max(1, Math.round(gravite)));
  return p * g;
}

export type NiveauCriticite = "FAIBLE" | "MOYEN" | "ELEVE" | "MAJEUR";

/** Niveau de criticité pour la couleur / le tri. */
export function niveauCriticite(c: number): NiveauCriticite {
  if (c >= 15) return "MAJEUR";
  if (c >= 9) return "ELEVE";
  if (c >= 4) return "MOYEN";
  return "FAIBLE";
}

export const LIBELLE_NIVEAU_CRITICITE: Record<NiveauCriticite, string> = {
  FAIBLE: "Faible",
  MOYEN: "Moyen",
  ELEVE: "Élevé",
  MAJEUR: "Majeur",
};

export const STATUTS_ACTION = ["A_FAIRE", "EN_COURS", "FAITE", "VERIFIEE"] as const;
export const LIBELLE_STATUT_ACTION: Record<string, string> = {
  A_FAIRE: "À faire",
  EN_COURS: "En cours",
  FAITE: "Faite",
  VERIFIEE: "Vérifiée",
};

export function actionEnRetard(dateEcheance: Date | null, statut: string, maintenant = new Date()): boolean {
  if (!dateEcheance) return false;
  if (statut === "FAITE" || statut === "VERIFIEE") return false;
  return dateEcheance < maintenant;
}
