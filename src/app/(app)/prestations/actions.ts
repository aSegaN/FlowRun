"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaPrestation, erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer, diff } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

function lire(donnees: FormData) {
  return {
    code: donnees.get("code"),
    libelle: donnees.get("libelle"),
    description: donnees.get("description"),
    famille: donnees.get("famille"),
    nature: donnees.get("nature"),
    unite: donnees.get("unite") || "U",
    prixUnitaire: donnees.get("prixUnitaire") || 0,
    coutStandard: donnees.get("coutStandard") || 0,
    tauxTva: donnees.get("tauxTva"),
  };
}

export async function creerPrestation(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("prestation.creer");
    const analyse = schemaPrestation.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    if (v.code && (await prisma.prestation.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code de prestation est déjà utilise." } };
    }

    const cree = await prisma.$transaction(async (tx) => {
      const code = v.code ?? (await attribuerNumero(tx, "PRESTATION"));
      return tx.prestation.create({
        data: {
          code,
          libelle: v.libelle,
          description: v.description ?? null,
          famille: v.famille,
          nature: v.nature,
          unite: v.unite,
          prixUnitaire: v.prixUnitaire,
          coutStandard: v.coutStandard,
          tauxTva: v.tauxTva ?? null,
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Prestation",
      entiteId: cree.id,
      session,
      resume: `Création de la prestation ${cree.code} — ${cree.libelle}.`,
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/prestations");
  redirect(`/prestations/${identifiant}`);
}

export async function modifierPrestation(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("prestation.modifier");
    const analyse = schemaPrestation.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const avant = await prisma.prestation.findUnique({ where: { id } });
    if (!avant) return { message: "Prestation introuvable." };

    if (v.code && v.code !== avant.code && (await prisma.prestation.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code de prestation est déjà utilise." } };
    }

    const apres = {
      code: v.code ?? avant.code,
      libelle: v.libelle,
      description: v.description ?? null,
      famille: v.famille,
      nature: v.nature,
      unite: v.unite,
      prixUnitaire: v.prixUnitaire,
      coutStandard: v.coutStandard,
      tauxTva: v.tauxTva ?? null,
    };

    await prisma.prestation.update({ where: { id }, data: apres });
    await tracer({
      action: "MODIFICATION",
      entite: "Prestation",
      entiteId: id,
      session,
      resume: `Modification de la prestation ${apres.code} — ${v.libelle}.`,
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/prestations");
  revalidatePath(`/prestations/${id}`);
  redirect(`/prestations/${id}`);
}

export async function basculerArchivagePrestation(id: string) {
  const session = await exigerPermissionAction("prestation.annuler");
  const p = await prisma.prestation.findUnique({ where: { id } });
  if (!p) return;
  const archive = p.archiveLe === null;
  await prisma.prestation.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null, actif: !archive },
  });
  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Prestation",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Reactivation"} de la prestation ${p.code} — ${p.libelle}.`,
  });
  revalidatePath("/prestations");
  revalidatePath(`/prestations/${id}`);
}
