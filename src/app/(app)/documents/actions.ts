"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation, peutAdministrerGed } from "@/lib/autorisation";
import { schemaDocument, erreursDeChamps, confidentialiteDossierRh } from "@/lib/validation";
import { enregistrerFichier, supprimerFichier } from "@/lib/stockage";
import { tracer } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

export async function televerserDocument(
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("document.creer");

    const fichier = donnees.get("fichier");
    if (!(fichier instanceof File) || fichier.size === 0) {
      return { erreurs: { fichier: "Choisissez un fichier a téléverser." } };
    }

    const analyse = schemaDocument.safeParse({
      // A defaut de nom saisi, on reprend le nom du fichier sans son extension.
      nom: String(donnees.get("nom") ?? "").trim() || fichier.name.replace(/\.[^.]+$/, ""),
      categorie: donnees.get("categorie"),
      confidentialite: donnees.get("confidentialite"),
      description: donnees.get("description"),
      tiersId: donnees.get("tiersId"),
      siteId: donnees.get("siteId"),
      projetId: donnees.get("projetId"),
      collaborateurId: donnees.get("collaborateurId"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    // Les pieces rattachees a un collaborateur (dossier du personnel) sont
    // sensibles : confidentialite d'au moins C2 (consultations tracees), en
    // complement du controle d'acces RH cote service de documents.
    const confidentialite = confidentialiteDossierRh(v.collaborateurId, v.confidentialite);

    let enregistre;
    try {
      enregistre = await enregistrerFichier(fichier);
    } catch (e) {
      return { erreurs: { fichier: e instanceof Error ? e.message : "Fichier refuse." } };
    }

    const cree = await prisma.document.create({
      data: {
        nom: v.nom,
        fichier: enregistre.fichier,
        typeMime: enregistre.typeMime,
        tailleOctets: enregistre.tailleOctets,
        categorie: v.categorie,
        confidentialite,
        description: v.description ?? null,
        tiersId: v.tiersId ?? null,
        siteId: v.siteId ?? null,
        projetId: v.projetId ?? null,
        collaborateurId: v.collaborateurId ?? null,
        televersePar: `${session.prenom} ${session.nom}`,
      },
    });

    await tracer({
      action: "CREATION",
      entite: "Document",
      entiteId: cree.id,
      session,
      resume: `Téléversement du document « ${cree.nom} » (${v.categorie}, ${confidentialite}).`,
    });

    revalidatePath("/documents");
    if (v.tiersId) revalidatePath(`/tiers/${v.tiersId}`);
    if (v.siteId) revalidatePath(`/sites/${v.siteId}`);
    if (v.projetId) revalidatePath(`/projets/${v.projetId}`);
    if (v.collaborateurId) revalidatePath(`/collaborateurs/${v.collaborateurId}`);

    return { ok: true, message: `Document « ${cree.nom} » ajoute.` };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/**
 * Archivage du document : la ligne reste, le fichier reste sur disque. La
 * suppression definitive est une decision separee, reservee a l'administrateur.
 */
export async function archiverDocument(id: string) {
  const session = await exigerPermissionAction("document.annuler");
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) return;

  const archive = document.archiveLe === null;
  await prisma.document.update({
    where: { id },
    data: { archiveLe: archive ? new Date() : null },
  });

  await tracer({
    action: archive ? "ANNULATION" : "MODIFICATION",
    entite: "Document",
    entiteId: id,
    session,
    resume: `${archive ? "Archivage" : "Restauration"} du document « ${document.nom} ».`,
  });

  revalidatePath("/documents");
}

/**
 * CA-04 : un document est une PIÈCE PROBANTE protégée lorsqu'il est rattaché à
 * une opération validée (facture client émise, facture fournisseur, dossier RH).
 * Sa suppression définitive est alors interdite — l'archivage suffit, la purge
 * est une opération d'administration hors application (runbook).
 */
async function estJustificatifProtege(document: {
  collaborateurId: string | null;
  projetId: string | null;
  tiersId: string | null;
}): Promise<boolean> {
  // Pièce de dossier du personnel : toujours protégée.
  if (document.collaborateurId) return true;
  if (document.projetId) {
    const [factures, facturesFournisseur] = await Promise.all([
      prisma.pieceVente.count({
        where: { projetId: document.projetId, type: { in: ["FACTURE", "FACTURE_ACOMPTE"] }, statut: { not: "BROUILLON" } },
      }),
      prisma.pieceAchat.count({
        where: { projetId: document.projetId, type: "FACTURE_FOURNISSEUR", statut: { not: "BROUILLON" } },
      }),
    ]);
    if (factures > 0 || facturesFournisseur > 0) return true;
  }
  if (document.tiersId) {
    const factures = await prisma.pieceVente.count({
      where: { clientId: document.tiersId, type: { in: ["FACTURE", "FACTURE_ACOMPTE"] }, statut: { not: "BROUILLON" } },
    });
    if (factures > 0) return true;
  }
  return false;
}

export async function supprimerDocument(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("document.annuler");
    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) return { message: "Document introuvable." };
    if (document.archiveLe === null) {
      return { message: "Archivez d'abord le document avant de le supprimer definitivement." };
    }

    // CA-04 : refus si pièce probante rattachée à une opération validée.
    if (await estJustificatifProtege(document)) {
      await tracer({
        action: "ACCES_REFUSE",
        entite: "Document",
        entiteId: id,
        session,
        resume: `Suppression définitive refusée : « ${document.nom} » est une pièce probante rattachée à une opération validée.`,
      });
      return {
        message:
          "Ce document est une pièce justificative rattachée à une opération validée. Il ne peut pas être supprimé définitivement ; il reste archivé.",
      };
    }

    // Purge définitive réservée à l'administration de la GED (super admin inclus).
    if (!peutAdministrerGed(session)) {
      return {
        message:
          "La suppression définitive est réservée à l'administration de la GED. Le document reste archivé.",
      };
    }

    // On supprime d'abord la ligne (commit), puis le fichier : en cas d'échec du
    // disque, on tolère un fichier orphelin plutôt qu'une ligne orpheline. Une
    // transaction SQLite ne peut pas rendre atomique une suppression de fichier.
    await prisma.document.delete({ where: { id } });
    try {
      await supprimerFichier(document.fichier);
    } catch (err) {
      console.error("[documents] fichier non supprimé après purge de la ligne", err);
    }

    await tracer({
      action: "SUPPRESSION",
      entite: "Document",
      entiteId: id,
      session,
      resume: `Suppression definitive du document « ${document.nom} » et de son fichier.`,
    });

    revalidatePath("/documents");
    return { ok: true, message: "Document supprimé." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
