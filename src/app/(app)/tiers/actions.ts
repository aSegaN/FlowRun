"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaTiers, schemaContact, erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer, diff } from "@/lib/audit";
import { texteDepuisListe } from "@/lib/utils";

export type EtatAction = {
  ok?: boolean;
  message?: string;
  erreurs?: Record<string, string>;
};

function donneesTiers(donnees: FormData) {
  return {
    natures: donnees.getAll("natures").map(String),
    raisonSociale: donnees.get("raisonSociale"),
    sigle: donnees.get("sigle"),
    formeJuridique: donnees.get("formeJuridique"),
    ninea: donnees.get("ninea"),
    rccm: donnees.get("rccm"),
    secteur: donnees.get("secteur"),
    adresse: donnees.get("adresse"),
    ville: donnees.get("ville"),
    region: donnees.get("region"),
    pays: donnees.get("pays") || "Senegal",
    telephone: donnees.get("telephone"),
    email: donnees.get("email"),
    siteWeb: donnees.get("siteWeb"),
    delaiPaiementJours: donnees.get("delaiPaiementJours"),
    plafondCredit: donnees.get("plafondCredit"),
    assujettiTva: donnees.get("assujettiTva") === "on",
    notes: donnees.get("notes"),
    contactNom: donnees.get("contactNom"),
    contactPrenom: donnees.get("contactPrenom"),
    contactFonction: donnees.get("contactFonction"),
    contactTelephone: donnees.get("contactTelephone"),
    contactEmail: donnees.get("contactEmail"),
  };
}

/** Le code porte la nature dominante : un client est CLI, un fournisseur FRN. */
function typeSequence(natures: string[]): "CLIENT" | "FOURNISSEUR" | "PARTENAIRE" {
  if (natures.includes("CLIENT")) return "CLIENT";
  if (natures.includes("FOURNISSEUR")) return "FOURNISSEUR";
  return "PARTENAIRE";
}

export async function creerTiers(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("tiers.creer");
    const analyse = schemaTiers.safeParse(donneesTiers(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const cree = await prisma.$transaction(async (tx) => {
      const code = await attribuerNumero(tx, typeSequence(v.natures));
      const tiers = await tx.tiers.create({
        data: {
          code,
          natures: texteDepuisListe(v.natures),
          raisonSociale: v.raisonSociale,
          sigle: v.sigle ?? null,
          formeJuridique: v.formeJuridique,
          ninea: v.ninea ?? null,
          rccm: v.rccm ?? null,
          secteur: v.secteur ?? null,
          adresse: v.adresse ?? null,
          ville: v.ville ?? null,
          region: v.region ?? null,
          pays: v.pays,
          telephone: v.telephone ?? null,
          email: v.email,
          siteWeb: v.siteWeb ?? null,
          delaiPaiementJours: v.delaiPaiementJours ?? null,
          plafondCredit: v.plafondCredit ?? null,
          assujettiTva: v.assujettiTva,
          notes: v.notes ?? null,
        },
      });
      // Personne à contacter obligatoire : créée comme contact principal.
      await tx.contact.create({
        data: {
          tiersId: tiers.id,
          nom: v.contactNom,
          prenom: v.contactPrenom ?? null,
          fonction: v.contactFonction ?? null,
          telephone: v.contactTelephone ?? null,
          email: v.contactEmail ?? null,
          principal: true,
        },
      });
      return tiers;
    });

    await tracer({
      action: "CREATION",
      entite: "Tiers",
      entiteId: cree.id,
      session,
      resume: `Création du tiers ${cree.code} — ${cree.raisonSociale}.`,
      details: { natures: cree.natures },
    });

    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }

  revalidatePath("/tiers");
  redirect(`/tiers/${identifiant}`);
}

export async function modifierTiers(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("tiers.modifier");
    const analyse = schemaTiers.safeParse(donneesTiers(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const avant = await prisma.tiers.findUnique({ where: { id } });
    if (!avant) return { message: "Tiers introuvable." };

    const apres = {
      natures: texteDepuisListe(v.natures),
      raisonSociale: v.raisonSociale,
      sigle: v.sigle ?? null,
      formeJuridique: v.formeJuridique,
      ninea: v.ninea ?? null,
      rccm: v.rccm ?? null,
      secteur: v.secteur ?? null,
      adresse: v.adresse ?? null,
      ville: v.ville ?? null,
      region: v.region ?? null,
      pays: v.pays,
      telephone: v.telephone ?? null,
      email: v.email,
      siteWeb: v.siteWeb ?? null,
      delaiPaiementJours: v.delaiPaiementJours ?? null,
      plafondCredit: v.plafondCredit ?? null,
      assujettiTva: v.assujettiTva,
      notes: v.notes ?? null,
    };

    const donneesContact = {
      nom: v.contactNom,
      prenom: v.contactPrenom ?? null,
      fonction: v.contactFonction ?? null,
      telephone: v.contactTelephone ?? null,
      email: v.contactEmail ?? null,
    };

    await prisma.$transaction(async (tx) => {
      await tx.tiers.update({ where: { id }, data: apres });
      // Met à jour la personne à contacter principale, ou la crée si absente.
      const principal = await tx.contact.findFirst({ where: { tiersId: id, principal: true } });
      if (principal) {
        await tx.contact.update({ where: { id: principal.id }, data: donneesContact });
      } else {
        await tx.contact.create({ data: { tiersId: id, principal: true, ...donneesContact } });
      }
    });

    await tracer({
      action: "MODIFICATION",
      entite: "Tiers",
      entiteId: id,
      session,
      resume: `Modification du tiers ${avant.code} — ${v.raisonSociale}.`,
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }

  revalidatePath("/tiers");
  revalidatePath(`/tiers/${id}`);
  redirect(`/tiers/${id}`);
}

/**
 * Archivage, jamais suppression : les pieces commerciales referencent le
 * tiers. Un tiers archive disparait des listes et des selecteurs mais reste
 * lisible sur l'historique.
 */
export async function basculerArchivageTiers(id: string) {
  const session = await exigerPermissionAction("tiers.annuler");
  const tiers = await prisma.tiers.findUnique({ where: { id } });
  if (!tiers) return;

  const archive = tiers.archiveLe === null;
  await prisma.tiers.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null, actif: !archive },
  });

  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Tiers",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Reactivation"} du tiers ${tiers.code} — ${tiers.raisonSociale}.`,
  });

  revalidatePath("/tiers");
  revalidatePath(`/tiers/${id}`);
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

export async function creerContact(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("contact.creer");
    const analyse = schemaContact.safeParse({
      tiersId: donnees.get("tiersId"),
      civilite: donnees.get("civilite"),
      nom: donnees.get("nom"),
      prenom: donnees.get("prenom"),
      fonction: donnees.get("fonction"),
      telephone: donnees.get("telephone"),
      email: donnees.get("email"),
      principal: donnees.get("principal") === "on",
      notes: donnees.get("notes"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.$transaction(async (tx) => {
      // Un seul contact principal par tiers.
      if (v.principal) {
        await tx.contact.updateMany({ where: { tiersId: v.tiersId }, data: { principal: false } });
      }
      await tx.contact.create({
        data: {
          tiersId: v.tiersId,
          civilite: v.civilite ?? null,
          nom: v.nom,
          prenom: v.prenom ?? null,
          fonction: v.fonction ?? null,
          telephone: v.telephone ?? null,
          email: v.email ?? null,
          principal: v.principal,
          notes: v.notes ?? null,
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Contact",
      entiteId: v.tiersId,
      session,
      resume: `Ajout du contact ${v.prenom ?? ""} ${v.nom}.`.trim(),
    });

    revalidatePath(`/tiers/${v.tiersId}`);
    return { ok: true, message: "Contact ajoute." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function supprimerContact(id: string, tiersId: string) {
  const session = await exigerPermissionAction("contact.annuler");
  const contact = await prisma.contact.findUnique({ where: { id } });
  if (!contact) return;

  // Un contact n'est reference par aucune piece : la suppression est sure.
  await prisma.contact.delete({ where: { id } });

  await tracer({
    action: "SUPPRESSION",
    entite: "Contact",
    entiteId: id,
    session,
    resume: `Suppression du contact ${contact.prenom ?? ""} ${contact.nom}.`.trim(),
  });

  revalidatePath(`/tiers/${tiersId}`);
}
