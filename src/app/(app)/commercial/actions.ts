"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation, controleSeparationDesTaches } from "@/lib/autorisation";
import { schemaPieceVente, schemaFacturation, schemaAvoir, type LigneVenteSaisie } from "@/lib/validation-ventes";
import { erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer } from "@/lib/audit";
import {
  calculerPiece, calculerLigne, LIBELLE_TYPE_PIECE, SEQUENCE_PAR_TYPE,
  peutTransformerEnCommande, peutFacturer, peutCreerAvoir, transitionDevisValide, estDevis,
  type TypePieceVente,
} from "@/lib/ventes";
import { recalculerReglementFacture, resteImputableVerrouille } from "@/lib/reglement";
import { executerAvecReessais, ErreurMetier } from "@/lib/concurrence";
import { notifierParPermission } from "@/lib/notifications";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

// ---------------------------------------------------------------------------
// Lecture du formulaire (lignes serialisees en JSON dans un champ cache)
// ---------------------------------------------------------------------------

function lirePiece(donnees: FormData) {
  let lignes: unknown[] = [];
  try {
    lignes = JSON.parse(String(donnees.get("lignes") ?? "[]"));
  } catch {
    lignes = [];
  }
  return {
    type: donnees.get("type"),
    clientId: donnees.get("clientId"),
    projetId: donnees.get("projetId"),
    contactNom: donnees.get("contactNom"),
    date: donnees.get("date") || new Date(),
    dateValidite: donnees.get("dateValidite"),
    objet: donnees.get("objet"),
    conditions: donnees.get("conditions"),
    notes: donnees.get("notes"),
    lignes,
  };
}

/** Prepare les lignes a ecrire, totaux de ligne calcules. */
function lignesAvecTotaux(lignes: LigneVenteSaisie[], assujettiTva: boolean) {
  return lignes.map((ligne, index) => {
    const t = calculerLigne(ligne, assujettiTva);
    return {
      ordre: index,
      prestationId: ligne.prestationId || null,
      designation: ligne.designation,
      description: ligne.description || null,
      quantite: ligne.quantite,
      unite: ligne.unite || "U",
      prixUnitaire: Math.round(ligne.prixUnitaire),
      remisePct: ligne.remisePct || 0,
      tauxTva: assujettiTva ? ligne.tauxTva || 0 : 0,
      totalHT: t.totalHT,
      totalTva: t.totalTva,
    };
  });
}

// ---------------------------------------------------------------------------
// Creation d'un devis / proforma
// ---------------------------------------------------------------------------

export async function creerDevis(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("devis.creer");
    const analyse = schemaPieceVente.safeParse(lirePiece(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const societe = await prisma.societe.findUnique({ where: { id: "societe" } });
    const assujettiTva = societe?.assujettiTva ?? false;

    const totaux = calculerPiece(v.lignes, assujettiTva);
    const lignes = lignesAvecTotaux(v.lignes, assujettiTva);
    const type = v.type as TypePieceVente;

    const cree = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, SEQUENCE_PAR_TYPE[type], v.date);
      return tx.pieceVente.create({
        data: {
          numero,
          type,
          statut: "BROUILLON",
          clientId: v.clientId,
          projetId: v.projetId ?? null,
          contactNom: v.contactNom ?? null,
          date: v.date,
          dateValidite: v.dateValidite ?? null,
          objet: v.objet ?? null,
          conditions: v.conditions ?? societe?.conditionsDevis ?? null,
          notes: v.notes ?? null,
          assujettiTva,
          tauxTva: societe?.tauxTva ?? 18,
          totalBrutHT: totaux.totalBrutHT,
          totalRemise: totaux.totalRemise,
          totalHT: totaux.totalHT,
          totalTva: totaux.totalTva,
          totalTTC: totaux.totalTTC,
          creeParId: session.id,
          lignes: { create: lignes },
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "PieceVente",
      entiteId: cree.id,
      session,
      resume: `Création du ${LIBELLE_TYPE_PIECE[type].toLowerCase()} ${cree.numero} (${totaux.totalTTC} F CFA TTC).`,
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/commercial/devis");
  redirect(`/commercial/devis/${identifiant}`);
}

// ---------------------------------------------------------------------------
// Modification d'un devis (uniquement en brouillon)
// ---------------------------------------------------------------------------

export async function modifierDevis(id: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("devis.modifier");
    const existant = await prisma.pieceVente.findUnique({ where: { id } });
    if (!existant) return { message: "Pièce introuvable." };
    if (!estDevis(existant.type)) return { message: "Seuls les devis et proformas sont modifiables ici." };
    if (existant.statut !== "BROUILLON") {
      return { message: "Un devis n'est modifiable qu'a l'état de brouillon. Repassez-le en brouillon d'abord." };
    }

    const analyse = schemaPieceVente.safeParse(lirePiece(donnees));
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const totaux = calculerPiece(v.lignes, existant.assujettiTva);
    const lignes = lignesAvecTotaux(v.lignes, existant.assujettiTva);

    await prisma.$transaction(async (tx) => {
      await tx.ligneVente.deleteMany({ where: { pieceId: id } });
      await tx.pieceVente.update({
        where: { id },
        data: {
          clientId: v.clientId,
          projetId: v.projetId ?? null,
          contactNom: v.contactNom ?? null,
          date: v.date,
          dateValidite: v.dateValidite ?? null,
          objet: v.objet ?? null,
          conditions: v.conditions ?? null,
          notes: v.notes ?? null,
          totalBrutHT: totaux.totalBrutHT,
          totalRemise: totaux.totalRemise,
          totalHT: totaux.totalHT,
          totalTva: totaux.totalTva,
          totalTTC: totaux.totalTTC,
          lignes: { create: lignes },
        },
      });
    });

    await tracer({
      action: "MODIFICATION",
      entite: "PieceVente",
      entiteId: id,
      session,
      resume: `Modification du devis ${existant.numero} (${totaux.totalTTC} F CFA TTC).`,
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/commercial/devis");
  revalidatePath(`/commercial/devis/${id}`);
  redirect(`/commercial/devis/${id}`);
}

// ---------------------------------------------------------------------------
// Changement de statut d'un devis
// ---------------------------------------------------------------------------

export async function changerStatutDevis(id: string, cible: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("devis.modifier");
    const devis = await prisma.pieceVente.findUnique({ where: { id } });
    if (!devis || !estDevis(devis.type)) return { message: "Devis introuvable." };

    if (!transitionDevisValide(devis.statut, cible)) {
      return { message: `Transition ${devis.statut} → ${cible} non autorisee.` };
    }

    // Accepter un devis engage l'entreprise : exige la permission de validation.
    if (cible === "ACCEPTE" && !session.estSuperAdmin && !session.permissions.has("devis.valider")) {
      return { message: "Marquer un devis comme accepte demande la permission de validation." };
    }

    await prisma.pieceVente.update({
      where: { id },
      data: {
        statut: cible,
        ...(cible === "ACCEPTE" ? { valideLe: new Date(), valideParId: session.id } : {}),
      },
    });

    await tracer({
      action: cible === "ACCEPTE" ? "VALIDATION" : "MODIFICATION",
      entite: "PieceVente",
      entiteId: id,
      session,
      resume: `Devis ${devis.numero} : statut ${devis.statut} → ${cible}.`,
    });

    revalidatePath(`/commercial/devis/${id}`);
    revalidatePath("/commercial/devis");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Transformation devis accepte -> commande
// ---------------------------------------------------------------------------

/** Copie l'entete et les lignes d'une piece source vers une nouvelle piece. */
async function copierPiece(
  tx: Prisma.TransactionClient,
  sourceId: string,
  cible: {
    type: TypePieceVente;
    numero: string;
    statut: string;
    creeParId: string;
    dateEcheance?: Date | null;
    estAcompte?: boolean;
    facteurMontant?: number; // pour un acompte : part du TTC (0-1)
  },
) {
  const source = await tx.pieceVente.findUniqueOrThrow({
    where: { id: sourceId },
    include: { lignes: { orderBy: { ordre: "asc" } } },
  });

  const facteur = cible.facteurMontant ?? 1;
  const acompte = cible.estAcompte ?? false;

  // Pour un acompte, on ne recopie pas les lignes detaillees : une seule ligne
  // « Acompte de X % sur la commande N° ... ».
  const lignes = acompte
    ? [
        {
          ordre: 0,
          designation: `Acompte de ${Math.round(facteur * 100)} % sur ${source.numero}`,
          quantite: 1,
          unite: "forfait",
          prixUnitaire: Math.round(source.totalHT * facteur),
          remisePct: 0,
          tauxTva: source.assujettiTva ? source.tauxTva : 0,
          totalHT: Math.round(source.totalHT * facteur),
          totalTva: Math.round(source.totalTva * facteur),
        },
      ]
    : source.lignes.map((l) => ({
        ordre: l.ordre,
        prestationId: l.prestationId,
        designation: l.designation,
        description: l.description,
        quantite: l.quantite,
        unite: l.unite,
        prixUnitaire: l.prixUnitaire,
        remisePct: l.remisePct,
        tauxTva: l.tauxTva,
        totalHT: l.totalHT,
        totalTva: l.totalTva,
      }));

  return tx.pieceVente.create({
    data: {
      numero: cible.numero,
      type: cible.type,
      statut: cible.statut,
      clientId: source.clientId,
      projetId: source.projetId,
      contactNom: source.contactNom,
      pieceSourceId: source.id,
      date: new Date(),
      dateEcheance: cible.dateEcheance ?? null,
      objet: source.objet,
      conditions: source.conditions,
      assujettiTva: source.assujettiTva,
      tauxTva: source.tauxTva,
      estAcompte: acompte,
      totalBrutHT: Math.round(source.totalBrutHT * facteur),
      totalRemise: Math.round(source.totalRemise * facteur),
      totalHT: Math.round(source.totalHT * facteur),
      totalTva: Math.round(source.totalTva * facteur),
      totalTTC: Math.round(source.totalTTC * facteur),
      creeParId: cible.creeParId,
      lignes: { create: lignes },
    },
  });
}

export async function transformerEnCommande(id: string): Promise<EtatAction> {
  let nouvelId: string | null = null;
  try {
    const session = await exigerPermissionAction("commande_client.creer");
    const devis = await prisma.pieceVente.findUnique({ where: { id } });
    if (!devis) return { message: "Devis introuvable." };
    if (!peutTransformerEnCommande(devis.type, devis.statut)) {
      return { message: "Seul un devis accepte peut être transforme en commande." };
    }

    const commande = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "COMMANDE_CLIENT");
      const c = await copierPiece(tx, id, {
        type: "COMMANDE",
        numero,
        statut: "CONFIRMEE",
        creeParId: session.id,
      });
      await tx.pieceVente.update({ where: { id }, data: { statut: "TRANSFORME" } });
      return c;
    });

    await tracer({
      action: "CREATION",
      entite: "PieceVente",
      entiteId: commande.id,
      session,
      resume: `Commande ${commande.numero} créée depuis le devis ${devis.numero}.`,
    });
    nouvelId = commande.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/commercial/devis");
  revalidatePath("/commercial/commandes");
  if (nouvelId) redirect(`/commercial/commandes/${nouvelId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Facturation d'une commande
// ---------------------------------------------------------------------------

export async function facturerCommande(id: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let nouvelId: string | null = null;
  try {
    const session = await exigerPermissionAction("facture.creer");
    const commande = await prisma.pieceVente.findUnique({ where: { id } });
    if (!commande) return { message: "Commande introuvable." };
    if (!peutFacturer(commande.type, commande.statut)) {
      return { message: "Cette commande ne peut pas être facturee dans son état actuel." };
    }
    // Separation des taches : l'emission de facture engage la societe — l'emetteur
    // doit differer du createur de la piece source (super admin excepte, trace).
    const separation = controleSeparationDesTaches(session, commande.creeParId);
    if (!separation.conforme) return { message: separation.message };

    const analyse = schemaFacturation.safeParse({
      mode: donnees.get("mode"),
      pourcentageAcompte: donnees.get("pourcentageAcompte") || undefined,
      dateEcheance: donnees.get("dateEcheance"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const societe = await prisma.societe.findUnique({ where: { id: "societe" } });
    const delai = societe?.delaiPaiementJours ?? 30;
    const echeance = v.dateEcheance ?? new Date(Date.now() + delai * 86400000);

    const estAcompte = v.mode === "ACOMPTE";
    const facteur = estAcompte ? (v.pourcentageAcompte ?? 0) / 100 : 1;

    const facture = await prisma.$transaction(async (tx) => {
      const sequence = estAcompte ? "FACTURE_ACOMPTE" : "FACTURE";
      const numero = await attribuerNumero(tx, sequence);
      const f = await copierPiece(tx, id, {
        type: estAcompte ? "FACTURE_ACOMPTE" : "FACTURE",
        numero,
        statut: "EMISE",
        creeParId: session.id,
        dateEcheance: echeance,
        estAcompte,
        facteurMontant: facteur,
      });
      // La commande passe a FACTUREE pour une facturation totale.
      if (!estAcompte) {
        await tx.pieceVente.update({ where: { id }, data: { statut: "FACTUREE" } });
      } else {
        await tx.pieceVente.update({ where: { id }, data: { statut: "EN_COURS" } });
      }
      return f;
    });

    await tracer({
      action: "CREATION",
      entite: "PieceVente",
      entiteId: facture.id,
      session,
      resume: `Facture ${facture.numero} ${estAcompte ? `(acompte ${v.pourcentageAcompte} %)` : "totale"} emise depuis la commande ${commande.numero}.`,
    });

    // Informe la finance (hors émetteur) qu'une facture attend encaissement.
    await notifierParPermission(
      "encaissement.creer",
      {
        type: "FACTURE_A_ENCAISSER",
        niveau: "INFO",
        titre: "Nouvelle facture émise",
        message: `${facture.numero} — ${facture.totalTTC} F CFA à encaisser.`,
        lien: `/commercial/factures/${facture.id}`,
        entite: "PieceVente",
        entiteId: facture.id,
      },
      [session.id],
    );
    nouvelId = facture.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/commercial/commandes");
  revalidatePath("/commercial/factures");
  if (nouvelId) redirect(`/commercial/factures/${nouvelId}`);
  return { ok: true };
}

/** Facture directe depuis un devis accepte (sans passer par la commande). */
export async function facturerDevisDirect(id: string): Promise<EtatAction> {
  let nouvelId: string | null = null;
  try {
    const session = await exigerPermissionAction("facture.creer");
    const devis = await prisma.pieceVente.findUnique({ where: { id } });
    if (!devis || !estDevis(devis.type) || devis.statut !== "ACCEPTE") {
      return { message: "Seul un devis accepte peut être facture directement." };
    }
    // Separation des taches : l'emission de facture engage la societe.
    const separation = controleSeparationDesTaches(session, devis.creeParId);
    if (!separation.conforme) return { message: separation.message };

    const societe = await prisma.societe.findUnique({ where: { id: "societe" } });
    const echeance = new Date(Date.now() + (societe?.delaiPaiementJours ?? 30) * 86400000);

    const facture = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "FACTURE");
      const f = await copierPiece(tx, id, {
        type: "FACTURE",
        numero,
        statut: "EMISE",
        creeParId: session.id,
        dateEcheance: echeance,
      });
      await tx.pieceVente.update({ where: { id }, data: { statut: "TRANSFORME" } });
      return f;
    });

    await tracer({
      action: "CREATION",
      entite: "PieceVente",
      entiteId: facture.id,
      session,
      resume: `Facture ${facture.numero} emise directement depuis le devis ${devis.numero}.`,
    });
    nouvelId = facture.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/commercial/factures");
  if (nouvelId) redirect(`/commercial/factures/${nouvelId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Avoir sur facture
// ---------------------------------------------------------------------------

export async function creerAvoir(factureId: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let nouvelId: string | null = null;
  try {
    const session = await exigerPermissionAction("facture.annuler");
    const facture = await prisma.pieceVente.findUnique({ where: { id: factureId } });
    if (!facture) return { message: "Facture introuvable." };
    if (!peutCreerAvoir(facture.type, facture.statut)) {
      return { message: "Un avoir ne peut être emis que sur une facture emise." };
    }

    const analyse = schemaAvoir.safeParse({
      motif: donnees.get("motif"),
      mode: donnees.get("mode"),
      montantTTC: donnees.get("montantTTC"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const montantTTC = v.mode === "TOTAL" ? facture.totalTTC : (v.montantTTC ?? 0);
    if (montantTTC <= 0 || montantTTC > facture.totalTTC) {
      return { erreurs: { montantTTC: "Montant d'avoir invalide (superieur au total de la facture)." } };
    }
    const facteur = facture.totalTTC > 0 ? montantTTC / facture.totalTTC : 0;

    // CA-02 : le plafond porte sur le RESTE IMPUTABLE (totalTTC − déjà réglé),
    // calculé sous verrou dans la transaction — et non sur le total brut. Un
    // avoir ne peut donc pas créer de crédit fictif ni rendre la marge négative.
    // Règle conservatrice documentée : sur une facture déjà soldée (reste nul),
    // un avoir supplémentaire impliquerait un remboursement, non modélisé → refus.
    let avoir!: { id: string; numero: string };
    try {
      avoir = await executerAvecReessais(() =>
        prisma.$transaction(
          async (tx) => {
            const { reste } = await resteImputableVerrouille(tx, facture.id);
            if (montantTTC > reste + 1) {
              throw new ErreurMetier(
                reste <= 0
                  ? "Facture déjà soldée : un avoir supplémentaire impliquerait un remboursement, non géré par l'application."
                  : `Avoir plafonné au reste imputable (${reste} F CFA).`,
                "montantTTC",
              );
            }
            const numero = await attribuerNumero(tx, "AVOIR");
            const a = await tx.pieceVente.create({
              data: {
                numero,
                type: "AVOIR",
                statut: "IMPUTE",
                clientId: facture.clientId,
                projetId: facture.projetId,
                pieceSourceId: facture.id,
                date: new Date(),
                objet: v.motif,
                assujettiTva: facture.assujettiTva,
                tauxTva: facture.tauxTva,
                totalBrutHT: Math.round(facture.totalBrutHT * facteur),
                totalRemise: Math.round(facture.totalRemise * facteur),
                totalHT: Math.round(facture.totalHT * facteur),
                totalTva: Math.round(facture.totalTva * facteur),
                totalTTC: montantTTC,
                creeParId: session.id,
                lignes: {
                  create: [
                    {
                      ordre: 0,
                      designation: `Avoir sur facture ${facture.numero} — ${v.motif}`,
                      quantite: 1,
                      unite: "forfait",
                      prixUnitaire: Math.round(facture.totalHT * facteur),
                      tauxTva: facture.assujettiTva ? facture.tauxTva : 0,
                      totalHT: Math.round(facture.totalHT * facteur),
                      totalTva: Math.round(facture.totalTva * facteur),
                    },
                  ],
                },
              },
            });
            // L'avoir reduit le reste a payer : on recalcule le statut de la facture.
            await recalculerReglementFacture(tx, facture.id);
            return a;
          },
          { timeout: 15000, maxWait: 15000 },
        ),
      );
    } catch (e) {
      if (e instanceof ErreurMetier) return { erreurs: { [e.champ ?? "montantTTC"]: e.message } };
      throw e;
    }

    await tracer({
      action: "ANNULATION",
      entite: "PieceVente",
      entiteId: avoir.id,
      session,
      resume: `Avoir ${avoir.numero} de ${montantTTC} F CFA sur la facture ${facture.numero} — ${v.motif}.`,
    });
    nouvelId = avoir.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath(`/commercial/factures/${factureId}`);
  revalidatePath("/commercial/factures");
  return { ok: true, message: "Avoir emis." };
}

// ---------------------------------------------------------------------------
// Annulation d'une piece (jamais de suppression)
// ---------------------------------------------------------------------------

export async function annulerPiece(id: string): Promise<EtatAction> {
  try {
    const piece = await prisma.pieceVente.findUnique({
      where: { id },
      include: { mouvements: { where: { annuleLe: null, sens: "ENTREE" } } },
    });
    if (!piece) return { message: "Pièce introuvable." };

    // La permission requise depend de la famille de piece ; le MODULE et la
    // permission sont contrôlés côté serveur et tout refus est tracé (CA-05).
    const permission = estDevis(piece.type) ? "devis.annuler" : "facture.annuler";
    const session = await exigerPermissionAction(permission);

    if (piece.mouvements.length > 0) {
      return { message: "Des encaissements sont imputes a cette pièce. Annulez-les d'abord." };
    }

    const statutAnnule = estDevis(piece.type) ? "REFUSE" : piece.type === "AVOIR" ? "ANNULE" : "ANNULEE";
    await prisma.pieceVente.update({ where: { id }, data: { statut: statutAnnule } });

    await tracer({
      action: "ANNULATION",
      entite: "PieceVente",
      entiteId: id,
      session,
      resume: `Pièce ${piece.numero} annulee (statut ${statutAnnule}).`,
    });

    revalidatePath(`/commercial/devis/${id}`);
    revalidatePath(`/commercial/factures/${id}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
