"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaSite, erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer, diff } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

function lire(donnees: FormData) {
  return {
    code: donnees.get("code"),
    nom: donnees.get("nom"),
    type: donnees.get("type"),
    appartenance: donnees.get("appartenance"),
    clientId: donnees.get("clientId"),
    adresse: donnees.get("adresse"),
    ville: donnees.get("ville"),
    region: donnees.get("region"),
    latitude: donnees.get("latitude"),
    longitude: donnees.get("longitude"),
    acces: donnees.get("acces"),
    notes: donnees.get("notes"),
  };
}

export async function creerSite(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("site.creer");
    const analyse = schemaSite.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    // Le code terrain prime quand il est fourni (DKR-0142 d'un operateur) ;
    // sinon FlowRun attribue le sien.
    if (v.code) {
      const existant = await prisma.site.findUnique({ where: { code: v.code } });
      if (existant) return { erreurs: { code: "Ce code de site est déjà utilise." } };
    }

    const cree = await prisma.$transaction(async (tx) => {
      const code = v.code ?? (await attribuerNumero(tx, "SITE"));
      return tx.site.create({
        data: {
          code,
          nom: v.nom,
          type: v.type,
          appartenance: v.appartenance,
          clientId: v.appartenance === "PROPRE" ? null : (v.clientId ?? null),
          adresse: v.adresse ?? null,
          ville: v.ville ?? null,
          region: v.region ?? null,
          latitude: v.latitude ?? null,
          longitude: v.longitude ?? null,
          acces: v.acces ?? null,
          notes: v.notes ?? null,
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Site",
      entiteId: cree.id,
      session,
      resume: `Création du site ${cree.code} — ${cree.nom}.`,
    });

    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/sites");
  redirect(`/sites/${identifiant}`);
}

export async function modifierSite(id: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("site.modifier");
    const analyse = schemaSite.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const avant = await prisma.site.findUnique({ where: { id } });
    if (!avant) return { message: "Site introuvable." };

    if (v.code && v.code !== avant.code) {
      const existant = await prisma.site.findUnique({ where: { code: v.code } });
      if (existant) return { erreurs: { code: "Ce code de site est déjà utilise." } };
    }

    const apres = {
      code: v.code ?? avant.code,
      nom: v.nom,
      type: v.type,
      appartenance: v.appartenance,
      clientId: v.appartenance === "PROPRE" ? null : (v.clientId ?? null),
      adresse: v.adresse ?? null,
      ville: v.ville ?? null,
      region: v.region ?? null,
      latitude: v.latitude ?? null,
      longitude: v.longitude ?? null,
      acces: v.acces ?? null,
      notes: v.notes ?? null,
    };

    await prisma.site.update({ where: { id }, data: apres });
    await tracer({
      action: "MODIFICATION",
      entite: "Site",
      entiteId: id,
      session,
      resume: `Modification du site ${apres.code} — ${v.nom}.`,
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/sites");
  revalidatePath(`/sites/${id}`);
  redirect(`/sites/${id}`);
}

export async function basculerArchivageSite(id: string) {
  const session = await exigerPermissionAction("site.annuler");
  const site = await prisma.site.findUnique({ where: { id } });
  if (!site) return;
  const archive = site.archiveLe === null;
  await prisma.site.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null, actif: !archive },
  });
  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Site",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Reactivation"} du site ${site.code} — ${site.nom}.`,
  });
  revalidatePath("/sites");
  revalidatePath(`/sites/${id}`);
}
