"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaCollaborateur, erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer, diff } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

function lire(donnees: FormData) {
  return {
    matricule: donnees.get("matricule"),
    nom: donnees.get("nom"),
    prenom: donnees.get("prenom"),
    utilisateurId: donnees.get("utilisateurId"),
    fonction: donnees.get("fonction"),
    departement: donnees.get("departement"),
    typeContrat: donnees.get("typeContrat"),
    dateEntree: donnees.get("dateEntree"),
    dateSortie: donnees.get("dateSortie"),
    telephone: donnees.get("telephone"),
    email: donnees.get("email"),
    adresse: donnees.get("adresse"),
    salaire: donnees.get("salaire") || 0,
    dateNaissance: donnees.get("dateNaissance"),
    lieuNaissance: donnees.get("lieuNaissance"),
    nationalite: donnees.get("nationalite"),
    numeroCni: donnees.get("numeroCni"),
    situationFamiliale: donnees.get("situationFamiliale"),
    nombreEnfants: donnees.get("nombreEnfants") || 0,
    numeroSecuriteSociale: donnees.get("numeroSecuriteSociale"),
    banque: donnees.get("banque"),
    numeroCompte: donnees.get("numeroCompte"),
    contactUrgenceNom: donnees.get("contactUrgenceNom"),
    contactUrgenceTelephone: donnees.get("contactUrgenceTelephone"),
  };
}

/** Champs du dossier administratif, communs a la creation et a la modification. */
function donneesDossier(v: {
  salaire: number;
  dateNaissance?: Date | null;
  lieuNaissance?: string | null;
  nationalite?: string | null;
  numeroCni?: string | null;
  situationFamiliale?: string | null;
  nombreEnfants: number;
  numeroSecuriteSociale?: string | null;
  banque?: string | null;
  numeroCompte?: string | null;
  contactUrgenceNom?: string | null;
  contactUrgenceTelephone?: string | null;
}) {
  return {
    salaire: v.salaire,
    dateNaissance: v.dateNaissance ?? null,
    lieuNaissance: v.lieuNaissance ?? null,
    nationalite: v.nationalite ?? null,
    numeroCni: v.numeroCni ?? null,
    situationFamiliale: v.situationFamiliale ?? null,
    nombreEnfants: v.nombreEnfants,
    numeroSecuriteSociale: v.numeroSecuriteSociale ?? null,
    banque: v.banque ?? null,
    numeroCompte: v.numeroCompte ?? null,
    contactUrgenceNom: v.contactUrgenceNom ?? null,
    contactUrgenceTelephone: v.contactUrgenceTelephone ?? null,
  };
}

function controlerDates(entree: Date | null, sortie: Date | null): string | null {
  if (entree && sortie && sortie < entree) {
    return "La date de sortie ne peut pas preceder la date d'entrée.";
  }
  return null;
}

export async function creerCollaborateur(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("collaborateur.creer");
    const analyse = schemaCollaborateur.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const erreurDates = controlerDates(v.dateEntree ?? null, v.dateSortie ?? null);
    if (erreurDates) return { erreurs: { dateSortie: erreurDates } };

    if (v.matricule && (await prisma.collaborateur.findUnique({ where: { matricule: v.matricule } }))) {
      return { erreurs: { matricule: "Ce matricule est déjà utilise." } };
    }
    if (v.utilisateurId && (await prisma.collaborateur.findUnique({ where: { utilisateurId: v.utilisateurId } }))) {
      return { erreurs: { utilisateurId: "Ce compte est déjà rattache a un autre collaborateur." } };
    }

    const cree = await prisma.$transaction(async (tx) => {
      const matricule = v.matricule ?? (await attribuerNumero(tx, "COLLABORATEUR"));
      return tx.collaborateur.create({
        data: {
          matricule,
          nom: v.nom,
          prenom: v.prenom,
          utilisateurId: v.utilisateurId ?? null,
          fonction: v.fonction ?? null,
          departement: v.departement ?? null,
          typeContrat: v.typeContrat,
          dateEntree: v.dateEntree ?? null,
          dateSortie: v.dateSortie ?? null,
          telephone: v.telephone,
          email: v.email,
          adresse: v.adresse,
          ...donneesDossier(v),
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Collaborateur",
      entiteId: cree.id,
      session,
      resume: `Création du collaborateur ${cree.matricule} — ${cree.prenom} ${cree.nom}.`,
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/collaborateurs");
  redirect(`/collaborateurs/${identifiant}`);
}

export async function modifierCollaborateur(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("collaborateur.modifier");
    const analyse = schemaCollaborateur.safeParse(lire(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const erreurDates = controlerDates(v.dateEntree ?? null, v.dateSortie ?? null);
    if (erreurDates) return { erreurs: { dateSortie: erreurDates } };

    const avant = await prisma.collaborateur.findUnique({ where: { id } });
    if (!avant) return { message: "Collaborateur introuvable." };

    if (v.matricule && v.matricule !== avant.matricule) {
      if (await prisma.collaborateur.findUnique({ where: { matricule: v.matricule } })) {
        return { erreurs: { matricule: "Ce matricule est déjà utilise." } };
      }
    }
    if (v.utilisateurId && v.utilisateurId !== avant.utilisateurId) {
      const occupe = await prisma.collaborateur.findUnique({ where: { utilisateurId: v.utilisateurId } });
      if (occupe) return { erreurs: { utilisateurId: "Ce compte est déjà rattache a un autre collaborateur." } };
    }

    const apres = {
      matricule: v.matricule ?? avant.matricule,
      nom: v.nom,
      prenom: v.prenom,
      utilisateurId: v.utilisateurId ?? null,
      fonction: v.fonction ?? null,
      departement: v.departement ?? null,
      typeContrat: v.typeContrat,
      dateEntree: v.dateEntree ?? null,
      dateSortie: v.dateSortie ?? null,
      telephone: v.telephone,
      email: v.email,
      adresse: v.adresse,
      ...donneesDossier(v),
    };

    await prisma.collaborateur.update({ where: { id }, data: apres });
    await tracer({
      action: "MODIFICATION",
      entite: "Collaborateur",
      entiteId: id,
      session,
      resume: `Modification du collaborateur ${apres.matricule} — ${v.prenom} ${v.nom}.`,
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/collaborateurs");
  revalidatePath(`/collaborateurs/${id}`);
  redirect(`/collaborateurs/${id}`);
}

/**
 * Archivage d'une piece du dossier de l'employe. Le fichier reste sur disque ;
 * c'est le meme principe que la gestion documentaire globale, mais l'action
 * rafraichit la fiche du collaborateur.
 */
export async function archiverPieceDossier(id: string, collaborateurId: string) {
  const session = await exigerPermissionAction("document.annuler");
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) return;
  const archive = doc.archiveLe === null;
  await prisma.document.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null },
  });
  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Document",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Restauration"} de la pièce « ${doc.nom} » du dossier.`,
  });
  revalidatePath(`/collaborateurs/${collaborateurId}`);
  revalidatePath("/documents");
}

export async function basculerArchivageCollaborateur(id: string) {
  const session = await exigerPermissionAction("collaborateur.annuler");
  const c = await prisma.collaborateur.findUnique({ where: { id } });
  if (!c) return;
  const archive = c.archiveLe === null;
  await prisma.collaborateur.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null, actif: !archive },
  });
  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Collaborateur",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Reactivation"} du collaborateur ${c.matricule} — ${c.prenom} ${c.nom}.`,
  });
  revalidatePath("/collaborateurs");
  revalidatePath(`/collaborateurs/${id}`);
}
