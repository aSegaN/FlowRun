"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaIncident, schemaRisque, schemaAction } from "@/lib/validation-phase4";
import { erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { criticite } from "@/lib/qhse";
import { tracer } from "@/lib/audit";
import { notifierParPermission } from "@/lib/notifications";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

// --- Incidents --------------------------------------------------------------

export async function creerIncident(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("incident.creer");
    const analyse = schemaIncident.safeParse({
      date: donnees.get("date") || new Date(),
      nature: donnees.get("nature"),
      gravite: donnees.get("gravite"),
      titre: donnees.get("titre"),
      description: donnees.get("description"),
      mesuresImmediates: donnees.get("mesuresImmediates"),
      siteId: donnees.get("siteId"),
      projetId: donnees.get("projetId"),
      collaborateurId: donnees.get("collaborateurId"),
      avecArret: donnees.get("avecArret") === "on",
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const cree = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "INCIDENT", v.date);
      return tx.incident.create({
        data: {
          numero, date: v.date, nature: v.nature, gravite: v.gravite,
          titre: v.titre, description: v.description, mesuresImmediates: v.mesuresImmediates ?? null,
          siteId: v.siteId ?? null, projetId: v.projetId ?? null, collaborateurId: v.collaborateurId ?? null,
          avecArret: v.avecArret, statut: "DECLARE", creeParId: session.id,
        },
      });
    });
    await tracer({ action: "CREATION", entite: "Incident", entiteId: cree.id, session, resume: `Incident ${cree.numero} déclaré — ${v.titre}.` });

    // Incident grave/critique : alerte les responsables QHSE (hors déclarant).
    if (v.gravite === "GRAVE" || v.gravite === "CRITIQUE") {
      await notifierParPermission(
        "incident.modifier",
        {
          type: "INCIDENT_GRAVE",
          niveau: v.gravite === "CRITIQUE" ? "CRITIQUE" : "ALERTE",
          titre: `Incident ${v.gravite.toLowerCase()} déclaré`,
          message: `${cree.numero} — ${v.titre}${v.avecArret ? " (avec arrêt de travail)" : ""}.`,
          lien: `/qhse/incidents/${cree.id}`,
          entite: "Incident",
          entiteId: cree.id,
        },
        [session.id],
      );
    }
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/qhse/incidents");
  redirect(`/qhse/incidents/${identifiant}`);
}

export async function changerStatutIncident(id: string, cible: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("incident.modifier");
    if (!["DECLARE", "EN_ANALYSE", "TRAITE", "CLOTURE"].includes(cible)) return { message: "Statut invalide." };
    const incident = await prisma.incident.findUnique({ where: { id } });
    if (!incident) return { message: "Incident introuvable." };
    await prisma.incident.update({ where: { id }, data: { statut: cible } });
    await tracer({ action: "MODIFICATION", entite: "Incident", entiteId: id, session, resume: `Incident ${incident.numero} : statut ${cible.replace(/_/g, " ").toLowerCase()}.` });
    revalidatePath(`/qhse/incidents/${id}`);
    revalidatePath("/qhse/incidents");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// --- Risques ----------------------------------------------------------------

export async function creerRisque(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("risque.creer");
    const analyse = schemaRisque.safeParse({
      libelle: donnees.get("libelle"),
      description: donnees.get("description"),
      categorie: donnees.get("categorie"),
      probabilite: donnees.get("probabilite"),
      gravite: donnees.get("gravite"),
      mesures: donnees.get("mesures"),
      siteId: donnees.get("siteId"),
      projetId: donnees.get("projetId"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;
    const crit = criticite(v.probabilite, v.gravite);

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "RISQUE");
      await tx.risque.create({
        data: {
          numero, libelle: v.libelle, description: v.description ?? null, categorie: v.categorie,
          probabilite: v.probabilite, gravite: v.gravite, criticite: crit, mesures: v.mesures ?? null,
          siteId: v.siteId ?? null, projetId: v.projetId ?? null, statut: "IDENTIFIE", creeParId: session.id,
        },
      });
    });
    await tracer({ action: "CREATION", entite: "Risque", session, resume: `Risque « ${v.libelle} » ajouté (criticité ${crit}).` });
    revalidatePath("/qhse/risques");
    return { ok: true, message: "Risque enregistré." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function changerStatutRisque(id: string, cible: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("risque.modifier"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  if (!["IDENTIFIE", "MAITRISE", "SURVEILLE", "CLOTURE"].includes(cible)) return;
  await prisma.risque.update({ where: { id }, data: { statut: cible } });
  await tracer({ action: "MODIFICATION", entite: "Risque", entiteId: id, session, resume: `Risque : statut ${cible.toLowerCase()}.` });
  revalidatePath("/qhse/risques");
}

// --- Actions correctives ----------------------------------------------------

export async function creerActionCorrective(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("action_corrective.creer");
    const analyse = schemaAction.safeParse({
      libelle: donnees.get("libelle"),
      description: donnees.get("description"),
      incidentId: donnees.get("incidentId"),
      risqueId: donnees.get("risqueId"),
      responsableId: donnees.get("responsableId"),
      dateEcheance: donnees.get("dateEcheance"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "ACTION");
      await tx.actionCorrective.create({
        data: {
          numero, libelle: v.libelle, description: v.description ?? null,
          incidentId: v.incidentId ?? null, risqueId: v.risqueId ?? null,
          responsableId: v.responsableId ?? null, dateEcheance: v.dateEcheance ?? null,
          statut: "A_FAIRE", creeParId: session.id,
        },
      });
    });
    await tracer({ action: "CREATION", entite: "ActionCorrective", entiteId: v.incidentId ?? v.risqueId ?? undefined, session, resume: `Action corrective « ${v.libelle} » créée.` });
    if (v.incidentId) revalidatePath(`/qhse/incidents/${v.incidentId}`);
    revalidatePath("/qhse/actions");
    return { ok: true, message: "Action créée." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function changerStatutAction(id: string, cible: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("action_corrective.modifier"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  if (!["A_FAIRE", "EN_COURS", "FAITE", "VERIFIEE"].includes(cible)) return;
  const action = await prisma.actionCorrective.findUnique({ where: { id } });
  if (!action) return;
  await prisma.actionCorrective.update({
    where: { id },
    data: { statut: cible, dateRealisation: ["FAITE", "VERIFIEE"].includes(cible) ? (action.dateRealisation ?? new Date()) : null },
  });
  await tracer({ action: cible === "VERIFIEE" ? "VALIDATION" : "MODIFICATION", entite: "ActionCorrective", entiteId: id, session, resume: `Action ${action.numero} : ${cible.replace(/_/g, " ").toLowerCase()}.` });
  if (action.incidentId) revalidatePath(`/qhse/incidents/${action.incidentId}`);
  revalidatePath("/qhse/actions");
}
