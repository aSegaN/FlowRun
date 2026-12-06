"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation, controleSeparationDesTaches } from "@/lib/autorisation";
import { lireSession } from "@/lib/session";
import {
  schemaDemandeAchat, schemaCommandeFournisseur, schemaFactureFournisseur,
  schemaPaiementFournisseur, type LigneAchatSaisie,
} from "@/lib/validation-ventes";
import { erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer } from "@/lib/audit";
import { calculerPiece, calculerLigne } from "@/lib/ventes";
import {
  peutCommander, peutReceptionner, peutFacturerAchat, transitionDemandeValide,
} from "@/lib/achats";
import { recalculerPaiementFacture, resteAPayerVerrouille } from "@/lib/paiement-achat";
import { executerAvecReessais, ErreurMetier } from "@/lib/concurrence";
import { notifierParPermission } from "@/lib/notifications";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

function lignesAchatAvecTotaux(lignes: LigneAchatSaisie[], assujettiTva: boolean) {
  return lignes.map((l, index) => {
    const t = calculerLigne({ quantite: l.quantite, prixUnitaire: l.prixUnitaire, remisePct: 0, tauxTva: l.tauxTva }, assujettiTva);
    return {
      ordre: index,
      prestationId: l.prestationId || null,
      designation: l.designation,
      description: l.description || null,
      quantite: l.quantite,
      unite: l.unite || "U",
      prixUnitaire: Math.round(l.prixUnitaire),
      tauxTva: assujettiTva ? l.tauxTva || 0 : 0,
      totalHT: t.totalHT,
      totalTva: t.totalTva,
    };
  });
}

function lireDemande(donnees: FormData) {
  let lignes: unknown[] = [];
  try {
    lignes = JSON.parse(String(donnees.get("lignes") ?? "[]"));
  } catch {
    lignes = [];
  }
  return {
    fournisseurId: donnees.get("fournisseurId"),
    projetId: donnees.get("projetId"),
    date: donnees.get("date") || new Date(),
    objet: donnees.get("objet"),
    reference: donnees.get("reference"),
    notes: donnees.get("notes"),
    lignes,
  };
}

// ===========================================================================
// Demande d'achat
// ===========================================================================

export async function creerDemande(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("demande_achat.creer");
    const analyse = schemaDemandeAchat.safeParse(lireDemande(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const societe = await prisma.societe.findUnique({ where: { id: "societe" } });
    const assujettiTva = societe?.assujettiTva ?? false;
    const totaux = calculerPiece(
      v.lignes.map((l) => ({ quantite: l.quantite, prixUnitaire: l.prixUnitaire, remisePct: 0, tauxTva: l.tauxTva })),
      assujettiTva,
    );

    const cree = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "DEMANDE_ACHAT", v.date);
      return tx.pieceAchat.create({
        data: {
          numero,
          type: "DEMANDE_ACHAT",
          statut: "SOUMISE",
          fournisseurId: v.fournisseurId ?? null,
          projetId: v.projetId ?? null,
          date: v.date,
          objet: v.objet,
          reference: v.reference ?? null,
          notes: v.notes ?? null,
          assujettiTva,
          tauxTva: societe?.tauxTva ?? 18,
          totalHT: totaux.totalHT,
          totalTva: totaux.totalTva,
          totalTTC: totaux.totalTTC,
          creeParId: session.id,
          lignes: { create: lignesAchatAvecTotaux(v.lignes, assujettiTva) },
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "PieceAchat",
      entiteId: cree.id,
      session,
      resume: `Demande d'achat ${cree.numero} soumise — ${v.objet} (${totaux.totalTTC} F CFA).`,
    });

    // Notifie les approbateurs (hors demandeur) qu'une demande attend validation.
    await notifierParPermission(
      "demande_achat.valider",
      {
        type: "DEMANDE_ACHAT_A_APPROUVER",
        niveau: "ALERTE",
        titre: "Demande d'achat à approuver",
        message: `${cree.numero} — ${v.objet} (${totaux.totalTTC} F CFA) attend votre approbation.`,
        lien: `/achats/demandes/${cree.id}`,
        entite: "PieceAchat",
        entiteId: cree.id,
      },
      [session.id],
    );
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/achats/demandes");
  redirect(`/achats/demandes/${identifiant}`);
}

/** Approbation / refus — separation des taches : approuveur distinct du demandeur. */
export async function changerStatutDemande(id: string, cible: string): Promise<EtatAction> {
  try {
    const demande = await prisma.pieceAchat.findUnique({ where: { id } });
    if (!demande || demande.type !== "DEMANDE_ACHAT") return { message: "Demande introuvable." };

    const permission = cible === "APPROUVEE" || cible === "REFUSEE" ? "demande_achat.valider" : "demande_achat.modifier";
    const session = await exigerPermissionAction(permission);

    if (!transitionDemandeValide(demande.statut, cible)) {
      return { message: `Transition ${demande.statut} → ${cible} non autorisee.` };
    }
    if (cible === "APPROUVEE") {
      const separation = controleSeparationDesTaches(session, demande.creeParId);
      if (!separation.conforme) return { message: separation.message };
    }

    await prisma.pieceAchat.update({
      where: { id },
      data: {
        statut: cible,
        ...(cible === "APPROUVEE" ? { approuveLe: new Date(), approuveParId: session.id } : {}),
      },
    });

    await tracer({
      action: cible === "APPROUVEE" ? "VALIDATION" : cible === "REFUSEE" ? "ANNULATION" : "MODIFICATION",
      entite: "PieceAchat",
      entiteId: id,
      session,
      resume: `Demande d'achat ${demande.numero} : ${demande.statut} → ${cible}.`,
    });

    revalidatePath(`/achats/demandes/${id}`);
    revalidatePath("/achats/demandes");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Transformation : demande -> commande fournisseur
// ===========================================================================

async function copierPieceAchat(
  tx: Prisma.TransactionClient,
  sourceId: string,
  cible: { type: string; numero: string; statut: string; creeParId: string; fournisseurId?: string; reference?: string | null; dateEcheance?: Date | null },
) {
  const source = await tx.pieceAchat.findUniqueOrThrow({
    where: { id: sourceId },
    include: { lignes: { orderBy: { ordre: "asc" } } },
  });
  return tx.pieceAchat.create({
    data: {
      numero: cible.numero,
      type: cible.type,
      statut: cible.statut,
      fournisseurId: cible.fournisseurId ?? source.fournisseurId,
      projetId: source.projetId,
      pieceSourceId: source.id,
      date: new Date(),
      dateEcheance: cible.dateEcheance ?? null,
      objet: source.objet,
      reference: cible.reference ?? source.reference,
      assujettiTva: source.assujettiTva,
      tauxTva: source.tauxTva,
      totalHT: source.totalHT,
      totalTva: source.totalTva,
      totalTTC: source.totalTTC,
      creeParId: cible.creeParId,
      lignes: {
        create: source.lignes.map((l) => ({
          ordre: l.ordre,
          prestationId: l.prestationId,
          designation: l.designation,
          description: l.description,
          quantite: l.quantite,
          unite: l.unite,
          prixUnitaire: l.prixUnitaire,
          tauxTva: l.tauxTva,
          totalHT: l.totalHT,
          totalTva: l.totalTva,
        })),
      },
    },
  });
}

export async function transformerEnCommandeF(id: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let nouvelId: string | null = null;
  try {
    const session = await exigerPermissionAction("commande_fournisseur.creer");
    const demande = await prisma.pieceAchat.findUnique({ where: { id } });
    if (!demande) return { message: "Demande introuvable." };
    if (!peutCommander(demande.type, demande.statut)) {
      return { message: "Seule une demande approuvée peut devenir une commande fournisseur." };
    }

    const analyse = schemaCommandeFournisseur.safeParse({
      fournisseurId: donnees.get("fournisseurId") || demande.fournisseurId,
      reference: donnees.get("reference"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const commande = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "COMMANDE_FOURNISSEUR");
      const c = await copierPieceAchat(tx, id, {
        type: "COMMANDE_FOURNISSEUR",
        numero,
        statut: "ENVOYEE",
        creeParId: session.id,
        fournisseurId: v.fournisseurId,
        reference: v.reference ?? null,
      });
      await tx.pieceAchat.update({ where: { id }, data: { statut: "TRANSFORMEE" } });
      return c;
    });

    await tracer({
      action: "CREATION",
      entite: "PieceAchat",
      entiteId: commande.id,
      session,
      resume: `Commande fournisseur ${commande.numero} créée depuis la demande ${demande.numero}.`,
    });
    nouvelId = commande.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/achats/demandes");
  revalidatePath("/achats/commandes");
  if (nouvelId) redirect(`/achats/commandes/${nouvelId}`);
  return { ok: true };
}

// ===========================================================================
// Reception d'une commande
// ===========================================================================

export async function receptionnerCommande(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("commande_fournisseur.valider");
    const commande = await prisma.pieceAchat.findUnique({ where: { id } });
    if (!commande) return { message: "Commande introuvable." };
    if (!peutReceptionner(commande.type, commande.statut)) {
      return { message: "Cette commande ne peut pas être réceptionnée dans son état actuel." };
    }

    await prisma.pieceAchat.update({
      where: { id },
      data: { statut: "RECEPTIONNEE", dateReception: new Date() },
    });

    await tracer({
      action: "VALIDATION",
      entite: "PieceAchat",
      entiteId: id,
      session,
      resume: `Réception de la commande fournisseur ${commande.numero}.`,
    });

    revalidatePath(`/achats/commandes/${id}`);
    revalidatePath("/achats/commandes");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Confirme une commande envoyee (accusé du fournisseur). */
export async function confirmerCommande(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("commande_fournisseur.modifier");
    const commande = await prisma.pieceAchat.findUnique({ where: { id } });
    if (!commande || commande.type !== "COMMANDE_FOURNISSEUR" || commande.statut !== "ENVOYEE") {
      return { message: "Commande introuvable ou non confirmable." };
    }
    await prisma.pieceAchat.update({ where: { id }, data: { statut: "CONFIRMEE" } });
    await tracer({ action: "MODIFICATION", entite: "PieceAchat", entiteId: id, session, resume: `Commande fournisseur ${commande.numero} confirmee.` });
    revalidatePath(`/achats/commandes/${id}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Facture fournisseur
// ===========================================================================

export async function facturerFournisseur(id: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let nouvelId: string | null = null;
  try {
    const session = await exigerPermissionAction("facture_fournisseur.creer");
    const commande = await prisma.pieceAchat.findUnique({ where: { id } });
    if (!commande) return { message: "Commande introuvable." };
    if (!peutFacturerAchat(commande.type, commande.statut)) {
      return { message: "Cette commande ne peut pas être facturee dans son état actuel." };
    }

    const analyse = schemaFactureFournisseur.safeParse({
      reference: donnees.get("reference"),
      dateEcheance: donnees.get("dateEcheance"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const societe = await prisma.societe.findUnique({ where: { id: "societe" } });
    const echeance = v.dateEcheance ?? new Date(Date.now() + (societe?.delaiPaiementJours ?? 30) * 86400000);

    const facture = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "FACTURE_FOURNISSEUR");
      const f = await copierPieceAchat(tx, id, {
        type: "FACTURE_FOURNISSEUR",
        numero,
        statut: "A_PAYER",
        creeParId: session.id,
        reference: v.reference,
        dateEcheance: echeance,
      });
      await tx.pieceAchat.update({ where: { id }, data: { statut: "FACTUREE" } });
      return f;
    });

    await tracer({
      action: "CREATION",
      entite: "PieceAchat",
      entiteId: facture.id,
      session,
      resume: `Facture fournisseur ${facture.numero} (réf. ${v.reference}) enregistrée depuis la commande ${commande.numero}.`,
    });
    nouvelId = facture.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/achats/commandes");
  revalidatePath("/achats/factures");
  if (nouvelId) redirect(`/achats/factures/${nouvelId}`);
  return { ok: true };
}

// ===========================================================================
// Paiement d'une facture fournisseur (mouvement de SORTIE)
// ===========================================================================

export async function payerFournisseur(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("mouvement.creer");
    const analyse = schemaPaiementFournisseur.safeParse({
      pieceAchatId: donnees.get("pieceAchatId"),
      date: donnees.get("date") || new Date(),
      montant: donnees.get("montant"),
      compteId: donnees.get("compteId"),
      modePaiement: donnees.get("modePaiement"),
      reference: donnees.get("reference"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const facture = await prisma.pieceAchat.findUnique({ where: { id: v.pieceAchatId } });
    if (!facture || facture.type !== "FACTURE_FOURNISSEUR") return { message: "Facture introuvable." };
    if (facture.statut === "ANNULEE") return { message: "Facture annulee." };

    // CA-01 (symétrique, côté décaissement) : plafond ATOMIQUE. Verrou
    // d'écriture + recalcul du reste dû dans la transaction ; réessai sur conflit.
    try {
      await executerAvecReessais(() =>
        prisma.$transaction(
          async (tx) => {
            const { reste } = await resteAPayerVerrouille(tx, facture.id);
            if (v.montant > reste + 1) {
              throw new ErreurMetier(`Montant superieur au reste du (${reste} F CFA).`, "montant");
            }
            const numero = await attribuerNumero(tx, "MOUVEMENT", v.date);
            await tx.mouvement.create({
              data: {
                numero,
                date: v.date,
                sens: "SORTIE",
                montant: v.montant,
                compteId: v.compteId,
                nature: "PAIEMENT_FOURNISSEUR",
                modePaiement: v.modePaiement,
                reference: v.reference ?? null,
                pieceAchatId: facture.id,
                tiersId: facture.fournisseurId,
                projetId: facture.projetId,
                libelle: `Paiement facture fournisseur ${facture.numero}`,
                creeParId: session.id,
              },
            });
            await recalculerPaiementFacture(tx, facture.id);
          },
          { timeout: 15000, maxWait: 15000 },
        ),
      );
    } catch (e) {
      if (e instanceof ErreurMetier) return { erreurs: { [e.champ ?? "montant"]: e.message } };
      throw e;
    }

    await tracer({
      action: "CREATION",
      entite: "Mouvement",
      entiteId: facture.id,
      session,
      resume: `Paiement de ${v.montant} F CFA sur la facture fournisseur ${facture.numero}.`,
    });

    revalidatePath(`/achats/factures/${facture.id}`);
    revalidatePath("/achats/factures");
    revalidatePath("/finances/tresorerie");
    return { ok: true, message: "Paiement enregistré." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function annulerPieceAchat(id: string): Promise<EtatAction> {
  try {
    const session = await lireSession();
    if (!session) return { message: "Session expiree." };
    const piece = await prisma.pieceAchat.findUnique({
      where: { id },
      include: { mouvements: { where: { annuleLe: null, sens: "SORTIE" } } },
    });
    if (!piece) return { message: "Pièce introuvable." };
    if (piece.mouvements.length > 0) {
      return { message: "Des paiements sont imputes a cette facture. Annulez-les d'abord." };
    }

    const permission =
      piece.type === "DEMANDE_ACHAT" ? "demande_achat.annuler"
      : piece.type === "COMMANDE_FOURNISSEUR" ? "commande_fournisseur.annuler"
      : "facture_fournisseur.annuler";
    if (!session.estSuperAdmin && !session.permissions.has(permission)) {
      return { message: "Vous n'avez pas l'autorisation d'annuler cette pièce." };
    }

    const statut = piece.type === "DEMANDE_ACHAT" ? "REFUSEE" : "ANNULEE";
    await prisma.pieceAchat.update({ where: { id }, data: { statut } });
    await tracer({ action: "ANNULATION", entite: "PieceAchat", entiteId: id, session, resume: `Pièce d'achat ${piece.numero} annulee.` });

    revalidatePath(`/achats/demandes/${id}`);
    revalidatePath(`/achats/commandes/${id}`);
    revalidatePath(`/achats/factures/${id}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
