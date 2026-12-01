"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaAbsence, schemaFeuilleTemps, schemaHabilitation } from "@/lib/validation-phase4";
import { erreursDeChamps } from "@/lib/validation";
import { joursOuvres } from "@/lib/rh";
import { tracer } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

// --- Absences / congés ------------------------------------------------------

export async function demanderAbsence(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("absence.creer");
    const analyse = schemaAbsence.safeParse({
      collaborateurId: donnees.get("collaborateurId"),
      type: donnees.get("type"),
      dateDebut: donnees.get("dateDebut"),
      dateFin: donnees.get("dateFin"),
      motif: donnees.get("motif"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const nbJours = joursOuvres(v.dateDebut, v.dateFin);
    const cree = await prisma.absence.create({
      data: {
        collaborateurId: v.collaborateurId,
        type: v.type,
        dateDebut: v.dateDebut,
        dateFin: v.dateFin,
        nbJours,
        motif: v.motif ?? null,
        statut: "DEMANDEE",
        creeParId: session.id,
      },
    });
    await tracer({ action: "CREATION", entite: "Absence", entiteId: cree.id, session, resume: `Demande d'absence (${v.type.toLowerCase()}, ${nbJours} j).` });
    revalidatePath("/rh/absences");
    return { ok: true, message: "Demande enregistrée." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function statuerAbsence(id: string, cible: "APPROUVEE" | "REFUSEE"): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("absence.valider");
    const absence = await prisma.absence.findUnique({ where: { id } });
    if (!absence || absence.statut !== "DEMANDEE") return { message: "Demande introuvable ou déjà traitée." };

    await prisma.absence.update({
      where: { id },
      data: { statut: cible, approuveLe: new Date(), approuveParId: session.id },
    });
    await tracer({ action: cible === "APPROUVEE" ? "VALIDATION" : "ANNULATION", entite: "Absence", entiteId: id, session, resume: `Absence ${cible === "APPROUVEE" ? "approuvée" : "refusée"}.` });
    revalidatePath("/rh/absences");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// --- Feuilles de temps (sans valorisation) ----------------------------------

export async function saisirTemps(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("feuille_temps.creer");
    const analyse = schemaFeuilleTemps.safeParse({
      collaborateurId: donnees.get("collaborateurId"),
      projetId: donnees.get("projetId"),
      date: donnees.get("date"),
      duree: donnees.get("duree"),
      activite: donnees.get("activite"),
      description: donnees.get("description"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.feuilleTemps.create({
      data: {
        collaborateurId: v.collaborateurId,
        projetId: v.projetId ?? null,
        date: v.date,
        duree: v.duree,
        activite: v.activite ?? null,
        description: v.description ?? null,
        creeParId: session.id,
      },
    });
    await tracer({ action: "CREATION", entite: "FeuilleTemps", session, resume: `Saisie de ${v.duree} j de temps.` });
    revalidatePath("/rh/temps");
    return { ok: true, message: "Temps enregistré." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function supprimerTemps(id: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("feuille_temps.annuler"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  await prisma.feuilleTemps.delete({ where: { id } }).catch(() => undefined);
  await tracer({ action: "SUPPRESSION", entite: "FeuilleTemps", entiteId: id, session, resume: "Ligne de temps supprimée." });
  revalidatePath("/rh/temps");
}

// --- Habilitations ----------------------------------------------------------

export async function ajouterHabilitation(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("collaborateur.modifier");
    const analyse = schemaHabilitation.safeParse({
      collaborateurId: donnees.get("collaborateurId"),
      type: donnees.get("type"),
      libelle: donnees.get("libelle"),
      organisme: donnees.get("organisme"),
      dateObtention: donnees.get("dateObtention"),
      dateExpiration: donnees.get("dateExpiration"),
      notes: donnees.get("notes"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.habilitation.create({
      data: {
        collaborateurId: v.collaborateurId,
        type: v.type,
        libelle: v.libelle,
        organisme: v.organisme ?? null,
        dateObtention: v.dateObtention ?? null,
        dateExpiration: v.dateExpiration ?? null,
        notes: v.notes ?? null,
      },
    });
    await tracer({ action: "CREATION", entite: "Habilitation", entiteId: v.collaborateurId, session, resume: `Habilitation « ${v.libelle} » ajoutée.` });
    revalidatePath(`/collaborateurs/${v.collaborateurId}`);
    revalidatePath("/rh");
    return { ok: true, message: "Habilitation ajoutée." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function supprimerHabilitation(id: string, collaborateurId: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("collaborateur.modifier"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  await prisma.habilitation.delete({ where: { id } }).catch(() => undefined);
  await tracer({ action: "SUPPRESSION", entite: "Habilitation", entiteId: collaborateurId, session, resume: "Habilitation supprimée." });
  revalidatePath(`/collaborateurs/${collaborateurId}`);
}
