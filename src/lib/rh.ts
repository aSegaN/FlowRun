/** Moteur RH : types d'absence, calcul de jours, états des habilitations. */

export const TYPES_ABSENCE = ["CONGE", "MALADIE", "ABSENCE", "RECUPERATION", "SANS_SOLDE", "FORMATION"] as const;
export const LIBELLE_TYPE_ABSENCE: Record<string, string> = {
  CONGE: "Congé",
  MALADIE: "Maladie",
  ABSENCE: "Absence",
  RECUPERATION: "Récupération",
  SANS_SOLDE: "Sans solde",
  FORMATION: "Formation",
};

export const STATUTS_ABSENCE = ["DEMANDEE", "APPROUVEE", "REFUSEE", "ANNULEE"] as const;
export const LIBELLE_STATUT_ABSENCE: Record<string, string> = {
  DEMANDEE: "À approuver",
  APPROUVEE: "Approuvée",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
};

/**
 * Nombre de jours ouvrés (lundi-vendredi) entre deux dates incluses.
 * Base simple, sans jours fériés — suffisant pour un suivi de congés de PME.
 */
export function joursOuvres(debut: Date, fin: Date): number {
  if (fin < debut) return 0;
  let jours = 0;
  const d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate()));
  const borne = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth(), fin.getUTCDate()));
  while (d <= borne) {
    const jour = d.getUTCDay();
    if (jour !== 0 && jour !== 6) jours++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return jours;
}

export const TYPES_HABILITATION = ["HABILITATION", "COMPETENCE", "FORMATION", "EPI"] as const;
export const LIBELLE_TYPE_HABILITATION: Record<string, string> = {
  HABILITATION: "Habilitation",
  COMPETENCE: "Compétence",
  FORMATION: "Formation",
  EPI: "EPI",
};

export type EtatHabilitation = "VALIDE" | "BIENTOT" | "EXPIREE" | "PERMANENTE";

/** État d'une habilitation selon sa date d'expiration (alerte à 60 jours). */
export function etatHabilitation(dateExpiration: Date | null, maintenant = new Date()): EtatHabilitation {
  if (!dateExpiration) return "PERMANENTE";
  const jours = Math.floor((dateExpiration.getTime() - maintenant.getTime()) / 86400000);
  if (jours < 0) return "EXPIREE";
  if (jours <= 60) return "BIENTOT";
  return "VALIDE";
}
