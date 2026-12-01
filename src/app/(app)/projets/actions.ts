"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaProjet, erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer, diff } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

function lire(donnees: FormData) {
  return {
    nom: donnees.get("nom"),
    description: donnees.get("description"),
    clientId: donnees.get("clientId"),
    famille: donnees.get("famille"),
    statut: donnees.get("statut"),
    dateDebut: donnees.get("dateDebut"),
    dateFinPrevue: donnees.get("dateFinPrevue"),
    dateFinReelle: donnees.get("dateFinReelle"),
    budgetVente: donnees.get("budgetVente") || 0,
    budgetCout: donnees.get("budgetCout") || 0,
    avancement: donnees.get("avancement") || 0,
    responsableId: donnees.get("responsableId"),
    notes: donnees.get("notes"),
    sites: donnees.getAll("sites").map(String),
  };
}

/**
 * Regles de coherence du cycle de vie. Elles sont volontairement souples en
 * amont (brouillon, preparation) et strictes a la cloture : un projet livre
 * ou cloture doit porter une date de fin reelle et un avancement a 100 %.
 */
function controlerCycleDeVie(v: {
  statut: string;
  dateDebut: Date | null;
  dateFinPrevue: Date | null;
  dateFinReelle: Date | null;
  avancement: number;
}): Record<string, string> | null {
  const erreurs: Record<string, string> = {};

  if (v.dateDebut && v.dateFinPrevue && v.dateFinPrevue < v.dateDebut) {
    erreurs.dateFinPrevue = "La fin prévue ne peut pas preceder le debut.";
  }
  if (v.dateDebut && v.dateFinReelle && v.dateFinReelle < v.dateDebut) {
    erreurs.dateFinReelle = "La fin réelle ne peut pas preceder le debut.";
  }
  if (["LIVRE", "CLOTURE"].includes(v.statut)) {
    if (!v.dateFinReelle) {
      erreurs.dateFinReelle = "Un projet livré ou clôturé doit porter une date de fin réelle.";
    }
    if (v.avancement !== 100) {
      erreurs.avancement = "Un projet livré ou clôturé est à 100 % d'avancement.";
    }
  }
  if (v.statut === "EN_COURS" && !v.dateDebut) {
    erreurs.dateDebut = "Un projet en cours doit porter une date de debut.";
  }

  return Object.keys(erreurs).length > 0 ? erreurs : null;
}

export async function creerProjet(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("projet.creer");
    const analyse = schemaProjet.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const erreurs = controlerCycleDeVie({
      statut: v.statut,
      dateDebut: v.dateDebut ?? null,
      dateFinPrevue: v.dateFinPrevue ?? null,
      dateFinReelle: v.dateFinReelle ?? null,
      avancement: v.avancement,
    });
    if (erreurs) return { erreurs };

    const cree = await prisma.$transaction(async (tx) => {
      const code = await attribuerNumero(tx, "PROJET");
      return tx.projet.create({
        data: {
          code,
          nom: v.nom,
          description: v.description ?? null,
          clientId: v.clientId ?? null,
          famille: v.famille,
          statut: v.statut,
          dateDebut: v.dateDebut ?? null,
          dateFinPrevue: v.dateFinPrevue ?? null,
          dateFinReelle: v.dateFinReelle ?? null,
          budgetVente: v.budgetVente,
          budgetCout: v.budgetCout,
          avancement: v.avancement,
          responsableId: v.responsableId ?? null,
          notes: v.notes ?? null,
          sites: { create: v.sites.map((siteId) => ({ siteId })) },
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Projet",
      entiteId: cree.id,
      session,
      resume: `Création du projet ${cree.code} — ${cree.nom}.`,
      details: { sites: v.sites.length, budgetVente: v.budgetVente },
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/projets");
  redirect(`/projets/${identifiant}`);
}

export async function modifierProjet(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("projet.modifier");
    const analyse = schemaProjet.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const erreurs = controlerCycleDeVie({
      statut: v.statut,
      dateDebut: v.dateDebut ?? null,
      dateFinPrevue: v.dateFinPrevue ?? null,
      dateFinReelle: v.dateFinReelle ?? null,
      avancement: v.avancement,
    });
    if (erreurs) return { erreurs };

    const avant = await prisma.projet.findUnique({ where: { id }, include: { sites: true } });
    if (!avant) return { message: "Projet introuvable." };

    const apres = {
      nom: v.nom,
      description: v.description ?? null,
      clientId: v.clientId ?? null,
      famille: v.famille,
      statut: v.statut,
      dateDebut: v.dateDebut ?? null,
      dateFinPrevue: v.dateFinPrevue ?? null,
      dateFinReelle: v.dateFinReelle ?? null,
      budgetVente: v.budgetVente,
      budgetCout: v.budgetCout,
      avancement: v.avancement,
      responsableId: v.responsableId ?? null,
      notes: v.notes ?? null,
    };

    await prisma.$transaction(async (tx) => {
      await tx.projet.update({ where: { id }, data: apres });

      // Synchronise la liste des sites sans perdre le statut d'avancement des
      // lignes conservees.
      const actuels = new Set(avant.sites.map((s) => s.siteId));
      const voulus = new Set(v.sites);
      const aSupprimer = [...actuels].filter((s) => !voulus.has(s));
      const aAjouter = [...voulus].filter((s) => !actuels.has(s));

      if (aSupprimer.length > 0) {
        await tx.projetSite.deleteMany({ where: { projetId: id, siteId: { in: aSupprimer } } });
      }
      for (const siteId of aAjouter) {
        await tx.projetSite.create({ data: { projetId: id, siteId } });
      }
    });

    await tracer({
      action: "MODIFICATION",
      entite: "Projet",
      entiteId: id,
      session,
      resume: `Modification du projet ${avant.code} — ${v.nom}.`,
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/projets");
  revalidatePath(`/projets/${id}`);
  redirect(`/projets/${id}`);
}

const STATUTS_SITE = ["A_PLANIFIER", "EN_COURS", "REALISE", "RECEPTIONNE", "RESERVE"];

/** Avancement d'un site du projet, saisi depuis la fiche projet. */
export async function changerStatutSite(projetSiteId: string, projetId: string, donnees: FormData) {
  const session = await exigerPermissionAction("projet.modifier");
  const statut = String(donnees.get("statut") ?? "");
  if (!STATUTS_SITE.includes(statut)) return;

  const ligne = await prisma.projetSite.findUnique({
    where: { id: projetSiteId },
    include: { site: { select: { nom: true } } },
  });
  if (!ligne || ligne.projetId !== projetId) return;

  await prisma.projetSite.update({ where: { id: projetSiteId }, data: { statut } });

  await tracer({
    action: "MODIFICATION",
    entite: "Projet",
    entiteId: projetId,
    session,
    resume: `Site « ${ligne.site.nom} » passe au statut ${statut.replace(/_/g, " ").toLowerCase()}.`,
  });

  revalidatePath(`/projets/${projetId}`);
}

export async function basculerArchivageProjet(id: string) {
  const session = await exigerPermissionAction("projet.annuler");
  const p = await prisma.projet.findUnique({ where: { id } });
  if (!p) return;
  const archive = p.archiveLe === null;
  await prisma.projet.update({ where: { id }, data: { archiveLe: archive ? new Date() : null } });
  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Projet",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Reactivation"} du projet ${p.code} — ${p.nom}.`,
  });
  revalidatePath("/projets");
  revalidatePath(`/projets/${id}`);
}
