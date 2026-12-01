"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import {
  schemaActivite, schemaOrdreTravail, schemaRapportIntervention, schemaPvReception, schemaReserve,
  schemaActiviteIntervention,
} from "@/lib/validation-operations";
import { erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer } from "@/lib/audit";
import {
  avancementProjet, transitionOtValide, exigeRapport,
  statutPvSigne, statutProjetSiteDepuisAvis, peutSignerPv,
} from "@/lib/operations";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

/**
 * Recalcule l'avancement du projet comme moyenne de ses activités. Si le projet
 * n'a aucune activité, on ne touche pas à la valeur saisie à la main.
 */
async function rafraichirAvancementProjet(tx: Prisma.TransactionClient, projetId: string) {
  const activites = await tx.activite.findMany({ where: { projetId }, select: { avancement: true, statut: true } });
  const avancement = avancementProjet(activites);
  if (avancement !== null) {
    await tx.projet.update({ where: { id: projetId }, data: { avancement } });
  }
}

// ===========================================================================
// Activités et jalons
// ===========================================================================

function lireActivite(projetId: string, donnees: FormData) {
  return {
    projetId,
    siteId: donnees.get("siteId"),
    libelle: donnees.get("libelle"),
    description: donnees.get("description"),
    type: donnees.get("type"),
    statut: donnees.get("statut"),
    responsableId: donnees.get("responsableId"),
    dateDebutPrevue: donnees.get("dateDebutPrevue"),
    dateFinPrevue: donnees.get("dateFinPrevue"),
    avancement: donnees.get("avancement") || 0,
  };
}

export async function creerActivite(projetId: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("activite.creer");
    const analyse = schemaActivite.safeParse(lireActivite(projetId, donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.$transaction(async (tx) => {
      const max = await tx.activite.aggregate({ where: { projetId }, _max: { ordre: true } });
      await tx.activite.create({
        data: {
          projetId,
          siteId: v.siteId ?? null,
          libelle: v.libelle,
          description: v.description ?? null,
          type: v.type,
          statut: v.statut,
          responsableId: v.responsableId ?? null,
          dateDebutPrevue: v.dateDebutPrevue ?? null,
          dateFinPrevue: v.dateFinPrevue ?? null,
          dateFinReelle: v.statut === "FAIT" ? new Date() : null,
          avancement: v.statut === "FAIT" ? 100 : v.statut === "A_FAIRE" ? 0 : v.avancement,
          ordre: (max._max.ordre ?? 0) + 1,
        },
      });
      await rafraichirAvancementProjet(tx, projetId);
    });

    await tracer({ action: "CREATION", entite: "Activite", entiteId: projetId, session, resume: `Activité « ${v.libelle} » ajoutée au projet.` });
    revalidatePath(`/projets/${projetId}/activités`);
    revalidatePath(`/projets/${projetId}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function changerStatutActivite(id: string, projetId: string, donnees: FormData): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("activite.modifier"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  const statut = String(donnees.get("statut") ?? "");
  if (!["A_FAIRE", "EN_COURS", "FAIT", "BLOQUE"].includes(statut)) return;

  await prisma.$transaction(async (tx) => {
    await tx.activite.update({
      where: { id },
      data: {
        statut,
        avancement: statut === "FAIT" ? 100 : statut === "A_FAIRE" ? 0 : undefined,
        dateFinReelle: statut === "FAIT" ? new Date() : null,
      },
    });
    await rafraichirAvancementProjet(tx, projetId);
  });

  await tracer({ action: "MODIFICATION", entite: "Activite", entiteId: id, session, resume: `Activité passée au statut ${statut.replace(/_/g, " ").toLowerCase()}.` });
  revalidatePath(`/projets/${projetId}/activités`);
  revalidatePath(`/projets/${projetId}`);
}

export async function supprimerActivite(id: string, projetId: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("activite.annuler"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  const activite = await prisma.activite.findUnique({ where: { id } });
  if (!activite || activite.projetId !== projetId) return;
  await prisma.$transaction(async (tx) => {
    await tx.activite.delete({ where: { id } });
    await rafraichirAvancementProjet(tx, projetId);
  });
  await tracer({ action: "SUPPRESSION", entite: "Activite", entiteId: id, session, resume: `Activité « ${activite.libelle} » supprimée.` });
  revalidatePath(`/projets/${projetId}/activités`);
  revalidatePath(`/projets/${projetId}`);
}

// ===========================================================================
// Ordres de travail
// ===========================================================================

export async function creerOT(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  let projetId: string;
  try {
    const session = await exigerPermissionAction("ordre_travail.creer");
    const analyse = schemaOrdreTravail.safeParse({
      projetId: donnees.get("projetId"),
      siteId: donnees.get("siteId"),
      objet: donnees.get("objet"),
      description: donnees.get("description"),
      responsableId: donnees.get("responsableId"),
      datePlanifiee: donnees.get("datePlanifiee"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const cree = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "ORDRE_TRAVAIL");
      return tx.ordreTravail.create({
        data: {
          numero,
          projetId: v.projetId,
          siteId: v.siteId ?? null,
          objet: v.objet,
          description: v.description ?? null,
          responsableId: v.responsableId ?? null,
          datePlanifiee: v.datePlanifiee ?? null,
          statut: "PLANIFIE",
          creeParId: session.id,
        },
      });
    });
    await tracer({ action: "CREATION", entite: "OrdreTravail", entiteId: cree.id, session, resume: `Ordre de travail ${cree.numero} créé — ${v.objet}.` });
    identifiant = cree.id;
    projetId = v.projetId;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath(`/projets/${projetId}/ot`);
  revalidatePath("/ordres-travail");
  redirect(`/ordres-travail/${identifiant}`);
}

export async function changerStatutOT(id: string, cible: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("ordre_travail.modifier");
    const ot = await prisma.ordreTravail.findUnique({ where: { id } });
    if (!ot) return { message: "Ordre de travail introuvable." };
    if (!transitionOtValide(ot.statut, cible)) {
      return { message: `Transition ${ot.statut} → ${cible} non autorisée.` };
    }

    const data: Prisma.OrdreTravailUpdateInput = { statut: cible };

    if (exigeRapport(cible)) {
      const analyse = schemaRapportIntervention.safeParse({
        compteRendu: donnees.get("compteRendu"),
        heuresPassees: donnees.get("heuresPassees"),
        dateRealisation: donnees.get("dateRealisation"),
      });
      if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
      data.compteRendu = analyse.data.compteRendu;
      data.heuresPassees = analyse.data.heuresPassees ?? null;
      data.dateRealisation = analyse.data.dateRealisation ?? new Date();
    }

    await prisma.ordreTravail.update({ where: { id }, data });
    await tracer({ action: cible === "ANNULE" ? "ANNULATION" : "MODIFICATION", entite: "OrdreTravail", entiteId: id, session, resume: `OT ${ot.numero} : ${ot.statut} → ${cible}.` });

    revalidatePath(`/ordres-travail/${id}`);
    revalidatePath("/ordres-travail");
    revalidatePath(`/projets/${ot.projetId}/ot`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Journal des activités d'un ordre de travail
// ===========================================================================

/**
 * Consigne une activité réalisée par une équipe sur un ordre de travail, quel
 * qu'en soit le type. Possible tant que l'OT n'est pas clôturé ou annulé.
 */
export async function ajouterActiviteIntervention(
  otId: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("ordre_travail.modifier");
    const ot = await prisma.ordreTravail.findUnique({ where: { id: otId }, select: { statut: true, numero: true, projetId: true } });
    if (!ot) return { message: "Ordre de travail introuvable." };
    if (["CLOTURE", "ANNULE"].includes(ot.statut)) {
      return { message: "Impossible d'ajouter une activité sur un ordre clôturé ou annulé." };
    }

    const analyse = schemaActiviteIntervention.safeParse({
      type: donnees.get("type"),
      libelle: donnees.get("libelle"),
      description: donnees.get("description"),
      intervenantId: donnees.get("intervenantId"),
      date: donnees.get("date") || new Date(),
      duree: donnees.get("duree"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.activiteIntervention.create({
      data: {
        ordreTravailId: otId,
        type: v.type,
        libelle: v.libelle,
        description: v.description ?? null,
        intervenantId: v.intervenantId ?? null,
        date: v.date,
        duree: v.duree ?? null,
        creeParId: session.id,
      },
    });
    await tracer({ action: "CREATION", entite: "OrdreTravail", entiteId: otId, session, resume: `OT ${ot.numero} : activité « ${v.libelle} » consignée.` });
    revalidatePath(`/ordres-travail/${otId}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function supprimerActiviteIntervention(id: string, otId: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("ordre_travail.modifier"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  const activite = await prisma.activiteIntervention.findUnique({ where: { id } });
  if (!activite || activite.ordreTravailId !== otId) return;
  await prisma.activiteIntervention.delete({ where: { id } });
  await tracer({ action: "SUPPRESSION", entite: "OrdreTravail", entiteId: otId, session, resume: `Activité « ${activite.libelle} » retirée du journal de l'OT.` });
  revalidatePath(`/ordres-travail/${otId}`);
}

// ===========================================================================
// PV de réception multisites
// ===========================================================================

export async function creerPv(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("pv_reception.creer");
    let sites: unknown[] = [];
    try {
      sites = JSON.parse(String(donnees.get("sites") ?? "[]"));
    } catch {
      sites = [];
    }
    const analyse = schemaPvReception.safeParse({
      projetId: donnees.get("projetId"),
      date: donnees.get("date") || new Date(),
      objet: donnees.get("objet"),
      signataireClient: donnees.get("signataireClient"),
      signataireEntreprise: donnees.get("signataireEntreprise"),
      observations: donnees.get("observations"),
      sites,
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const cree = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "PV_RECEPTION");
      return tx.pvReception.create({
        data: {
          numero,
          projetId: v.projetId,
          date: v.date,
          objet: v.objet ?? null,
          statut: "BROUILLON",
          signataireClient: v.signataireClient ?? null,
          signataireEntreprise: v.signataireEntreprise ?? null,
          observations: v.observations ?? null,
          creeParId: session.id,
          sites: { create: v.sites.map((s) => ({ siteId: s.siteId, avis: s.avis })) },
        },
      });
    });
    await tracer({ action: "CREATION", entite: "PvReception", entiteId: cree.id, session, resume: `PV de réception ${cree.numero} créé (${v.sites.length} site(s)).` });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  redirect(`/projets/pv/${identifiant}`);
}

export async function ajouterReserve(pvId: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("pv_reception.modifier");
    const analyse = schemaReserve.safeParse({
      pvId,
      siteId: donnees.get("siteId"),
      libelle: donnees.get("libelle"),
      gravite: donnees.get("gravite"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.pvReserve.create({
      data: { pvId, siteId: v.siteId ?? null, libelle: v.libelle, gravite: v.gravite, statut: "OUVERTE" },
    });
    await tracer({ action: "CREATION", entite: "PvReception", entiteId: pvId, session, resume: `Réserve ${v.gravite.toLowerCase()} ajoutée au PV.` });
    revalidatePath(`/projets/pv/${pvId}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function leverReserve(id: string, pvId: string): Promise<void> {
  let session;
  try {
    session = await exigerPermissionAction("pv_reception.modifier"); // CA-05 : module + permission + trace
  } catch (e) {
    if (e instanceof ErreurAutorisation) return;
    throw e;
  }
  await prisma.pvReserve.update({ where: { id }, data: { statut: "LEVEE", dateLevee: new Date() } });
  await tracer({ action: "MODIFICATION", entite: "PvReception", entiteId: pvId, session, resume: "Réserve levée." });
  revalidatePath(`/projets/pv/${pvId}`);
}

/**
 * Signe le PV : calcule son statut (SIGNE / RESERVE) et répercute l'avis de
 * chaque site sur le statut du site dans le projet (RECEPTIONNE / RESERVE).
 */
export async function signerPv(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("pv_reception.valider");
    const pv = await prisma.pvReception.findUnique({
      where: { id },
      include: { sites: true, reserves: true },
    });
    if (!pv) return { message: "PV introuvable." };
    if (!peutSignerPv(pv.statut)) return { message: "Ce PV est déjà signé." };
    if (pv.sites.length === 0) return { message: "Aucun site sur ce PV." };

    const reservesOuvertes = pv.reserves.filter((r) => r.statut === "OUVERTE").length;
    const statut = statutPvSigne(pv.sites.map((s) => s.avis), reservesOuvertes);

    await prisma.$transaction(async (tx) => {
      await tx.pvReception.update({ where: { id }, data: { statut } });
      // Répercussion sur le statut de chaque site du projet.
      for (const s of pv.sites) {
        const statutSite = statutProjetSiteDepuisAvis(s.avis);
        await tx.projetSite.updateMany({
          where: { projetId: pv.projetId, siteId: s.siteId },
          data: { statut: statutSite },
        });
      }
    });

    await tracer({ action: "VALIDATION", entite: "PvReception", entiteId: id, session, resume: `PV ${pv.numero} signé (${statut === "RESERVE" ? "avec réserves" : "sans réserve"}).` });
    revalidatePath(`/projets/pv/${id}`);
    revalidatePath(`/projets/${pv.projetId}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function supprimerPvBrouillon(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("pv_reception.annuler");
    const pv = await prisma.pvReception.findUnique({ where: { id } });
    if (!pv) return { message: "PV introuvable." };
    if (pv.statut !== "BROUILLON") return { message: "Seul un PV en brouillon peut être supprimé." };
    const projetId = pv.projetId;
    await prisma.pvReception.delete({ where: { id } });
    await tracer({ action: "SUPPRESSION", entite: "PvReception", entiteId: id, session, resume: `PV brouillon ${pv.numero} supprimé.` });
    revalidatePath(`/projets/${projetId}`);
    redirect(`/projets/${projetId}/pv`);
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  return { ok: true };
}
