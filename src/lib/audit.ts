import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { UtilisateurSession } from "@/lib/session";

export const ACTIONS_AUDIT = [
  "CONNEXION",
  "ECHEC_CONNEXION",
  "DECONNEXION",
  "CREATION",
  "MODIFICATION",
  "SUPPRESSION",
  "VALIDATION",
  "ANNULATION",
  "EXPORT",
  "ACCES_REFUSE",
  "PARAMETRAGE",
] as const;
export type ActionAudit = (typeof ACTIONS_AUDIT)[number];

export const LIBELLE_ACTION_AUDIT: Record<ActionAudit, string> = {
  CONNEXION: "Connexion",
  ECHEC_CONNEXION: "Échec de connexion",
  DECONNEXION: "Déconnexion",
  CREATION: "Création",
  MODIFICATION: "Modification",
  SUPPRESSION: "Suppression",
  VALIDATION: "Validation",
  ANNULATION: "Annulation",
  EXPORT: "Export",
  ACCES_REFUSE: "Accès refusé",
  PARAMETRAGE: "Paramétrage",
};

type EntreeAudit = {
  action: ActionAudit;
  entite: string;
  entiteId?: string | null;
  resume: string;
  details?: unknown;
  session?: UtilisateurSession | null;
  /** Acteur libre quand il n'y a pas de session (tentative de connexion). */
  acteur?: string;
};

/**
 * Trace une operation. Volontairement tolerant aux pannes : un echec
 * d'ecriture du journal ne doit jamais annuler l'operation metier, mais il
 * est remonte dans la console serveur.
 */
export async function tracer(entree: EntreeAudit): Promise<void> {
  try {
    let ip: string | null = null;
    try {
      const h = await headers();
      ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    } catch {
      ip = null;
    }

    const acteur =
      entree.acteur ??
      (entree.session ? `${entree.session.prenom} ${entree.session.nom} <${entree.session.email}>` : "système");

    await prisma.journalAudit.create({
      data: {
        utilisateurId: entree.session?.id ?? null,
        acteur,
        action: entree.action,
        entite: entree.entite,
        entiteId: entree.entiteId ?? null,
        resume: entree.resume.slice(0, 500),
        details: entree.details === undefined ? null : JSON.stringify(entree.details).slice(0, 8000),
        adresseIp: ip,
      },
    });
  } catch (e) {
    console.error("[audit] ecriture impossible", e);
  }
}

/** Variante transactionnelle : la trace fait partie de l'operation atomique. */
export async function tracerDans(
  tx: Prisma.TransactionClient,
  entree: EntreeAudit & { adresseIp?: string | null },
): Promise<void> {
  const acteur =
    entree.acteur ??
    (entree.session ? `${entree.session.prenom} ${entree.session.nom} <${entree.session.email}>` : "système");
  await tx.journalAudit.create({
    data: {
      utilisateurId: entree.session?.id ?? null,
      acteur,
      action: entree.action,
      entite: entree.entite,
      entiteId: entree.entiteId ?? null,
      resume: entree.resume.slice(0, 500),
      details: entree.details === undefined ? null : JSON.stringify(entree.details).slice(0, 8000),
      adresseIp: entree.adresseIp ?? null,
    },
  });
}

/** Compare deux objets et ne retient que les champs qui changent. */
export function diff<T extends Record<string, unknown>>(
  avant: T | null,
  apres: Partial<T>,
): Record<string, { avant: unknown; apres: unknown }> {
  const resultat: Record<string, { avant: unknown; apres: unknown }> = {};
  for (const [cle, valeurApres] of Object.entries(apres)) {
    const valeurAvant = avant ? avant[cle] : undefined;
    const a = valeurAvant instanceof Date ? valeurAvant.toISOString() : valeurAvant;
    const b = valeurApres instanceof Date ? valeurApres.toISOString() : valeurApres;
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      resultat[cle] = { avant: a ?? null, apres: b ?? null };
    }
  }
  return resultat;
}
