"use server";

import { revalidatePath } from "next/cache";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { creerSauvegarde, restaurerSauvegarde } from "@/lib/sauvegarde";
import { tracer } from "@/lib/audit";

export type EtatSauvegarde = { ok?: boolean; message?: string };

export async function lancerSauvegarde(
  _etat: EtatSauvegarde,
  donnees: FormData,
): Promise<EtatSauvegarde> {
  try {
    const session = await exigerPermissionAction("sauvegarde.administrer");
    const etiquette = String(donnees.get("etiquette") ?? "").trim() || undefined;

    const sauvegarde = await creerSauvegarde(etiquette);

    await tracer({
      action: "PARAMETRAGE",
      entite: "Sauvegarde",
      entiteId: sauvegarde.nom,
      session,
      resume: `Sauvegarde créée : ${sauvegarde.nom} (${Math.round(sauvegarde.octets / 1024)} Ko).`,
    });

    revalidatePath("/administration/sauvegardes");
    return { ok: true, message: `Sauvegarde créée : ${sauvegarde.nom}.` };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    return {
      message: `Échec de la sauvegarde : ${e instanceof Error ? e.message : "erreur inconnue"}.`,
    };
  }
}

/**
 * Restauration. Exige la saisie litterale de RESTAURER : l'operation remplace
 * la base courante et ne doit jamais partir d'un clic accidentel.
 */
export async function lancerRestauration(
  _etat: EtatSauvegarde,
  donnees: FormData,
): Promise<EtatSauvegarde> {
  try {
    const session = await exigerPermissionAction("sauvegarde.administrer");

    const confirmation = String(donnees.get("confirmation") ?? "").trim();
    if (confirmation !== "RESTAURER") {
      return { message: "Saisissez exactement RESTAURER pour confirmer l'opération." };
    }

    const fichier = String(donnees.get("fichier") ?? "");
    if (!fichier) return { message: "Aucune sauvegarde selectionnee." };

    // Trace AVANT la bascule : apres restauration, le journal est celui de la
    // sauvegarde et ne contiendrait pas cette entree.
    await tracer({
      action: "PARAMETRAGE",
      entite: "Sauvegarde",
      entiteId: fichier,
      session,
      resume: `Restauration demandee depuis ${fichier}.`,
    });

    const { securite } = await restaurerSauvegarde(fichier);

    return {
      ok: true,
      message: `Base restauree depuis ${fichier}. L'état précédent a ete conserve dans ${securite.split("/").pop()}. Redemarrez l'application (Ctrl+C puis npm run dev) pour que toutes les connexions reprennent sur la base restauree.`,
    };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    return {
      message: `Échec de la restauration : ${e instanceof Error ? e.message : "erreur inconnue"}.`,
    };
  }
}
