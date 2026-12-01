"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaEquipement, erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer, diff } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

function lire(donnees: FormData) {
  return {
    code: donnees.get("code"),
    libelle: donnees.get("libelle"),
    categorie: donnees.get("categorie"),
    marque: donnees.get("marque"),
    modele: donnees.get("modele"),
    numeroSerie: donnees.get("numeroSerie"),
    immatriculation: donnees.get("immatriculation"),
    dateAcquisition: donnees.get("dateAcquisition"),
    valeurAcquisition: donnees.get("valeurAcquisition"),
    etat: donnees.get("etat"),
    siteId: donnees.get("siteId"),
    prochaineMaintenance: donnees.get("prochaineMaintenance"),
    notes: donnees.get("notes"),
  };
}

/**
 * Coherence metier : un equipement affecte doit porter un site, et un
 * equipement sans site ne peut pas etre « affecte ».
 */
function controlerCoherence(etat: string, siteId: string | null): string | null {
  if (etat === "AFFECTE" && !siteId) {
    return "Un équipement affecte doit être rattache a un site.";
  }
  return null;
}

export async function creerEquipement(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("equipement.creer");
    const analyse = schemaEquipement.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const incoherence = controlerCoherence(v.etat, v.siteId ?? null);
    if (incoherence) return { erreurs: { siteId: incoherence } };

    if (v.code && (await prisma.equipement.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code d'équipement est déjà utilise." } };
    }

    const cree = await prisma.$transaction(async (tx) => {
      const code = v.code ?? (await attribuerNumero(tx, "EQUIPEMENT"));
      return tx.equipement.create({
        data: {
          code,
          libelle: v.libelle,
          categorie: v.categorie,
          marque: v.marque ?? null,
          modele: v.modele ?? null,
          numeroSerie: v.numeroSerie ?? null,
          immatriculation: v.immatriculation ?? null,
          dateAcquisition: v.dateAcquisition ?? null,
          valeurAcquisition: v.valeurAcquisition ?? null,
          etat: v.etat,
          siteId: v.siteId ?? null,
          prochaineMaintenance: v.prochaineMaintenance ?? null,
          notes: v.notes ?? null,
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Equipement",
      entiteId: cree.id,
      session,
      resume: `Création de l'équipement ${cree.code} — ${cree.libelle}.`,
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/equipements");
  redirect(`/équipements/${identifiant}`);
}

export async function modifierEquipement(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("equipement.modifier");
    const analyse = schemaEquipement.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const incoherence = controlerCoherence(v.etat, v.siteId ?? null);
    if (incoherence) return { erreurs: { siteId: incoherence } };

    const avant = await prisma.equipement.findUnique({ where: { id } });
    if (!avant) return { message: "Équipement introuvable." };

    if (v.code && v.code !== avant.code && (await prisma.equipement.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code d'équipement est déjà utilise." } };
    }

    const apres = {
      code: v.code ?? avant.code,
      libelle: v.libelle,
      categorie: v.categorie,
      marque: v.marque ?? null,
      modele: v.modele ?? null,
      numeroSerie: v.numeroSerie ?? null,
      immatriculation: v.immatriculation ?? null,
      dateAcquisition: v.dateAcquisition ?? null,
      valeurAcquisition: v.valeurAcquisition ?? null,
      etat: v.etat,
      siteId: v.siteId ?? null,
      prochaineMaintenance: v.prochaineMaintenance ?? null,
      notes: v.notes ?? null,
    };

    await prisma.equipement.update({ where: { id }, data: apres });
    await tracer({
      action: "MODIFICATION",
      entite: "Equipement",
      entiteId: id,
      session,
      resume: `Modification de l'équipement ${apres.code} — ${v.libelle}.`,
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/equipements");
  revalidatePath(`/équipements/${id}`);
  redirect(`/équipements/${id}`);
}

export async function basculerArchivageEquipement(id: string) {
  const session = await exigerPermissionAction("equipement.annuler");
  const e = await prisma.equipement.findUnique({ where: { id } });
  if (!e) return;
  const archive = e.archiveLe === null;
  await prisma.equipement.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null, actif: !archive },
  });
  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Equipement",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Reactivation"} de l'équipement ${e.code} — ${e.libelle}.`,
  });
  revalidatePath("/equipements");
  revalidatePath(`/équipements/${id}`);
}
