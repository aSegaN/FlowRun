"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import {
  schemaCompte, schemaMouvement, schemaEncaissement, schemaDepense,
} from "@/lib/validation-ventes";
import { erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer } from "@/lib/audit";
import { recalculerReglementFacture, resteImputableVerrouille } from "@/lib/reglement";
import { executerAvecReessais, ErreurMetier } from "@/lib/concurrence";
import { enregistrerFichier } from "@/lib/stockage";
import { calculerLigne } from "@/lib/ventes";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

// ===========================================================================
// Comptes de tresorerie
// ===========================================================================

export async function creerCompte(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("compte.creer");
    const analyse = schemaCompte.safeParse({
      code: donnees.get("code"),
      libelle: donnees.get("libelle"),
      type: donnees.get("type"),
      banque: donnees.get("banque"),
      numeroCompte: donnees.get("numeroCompte"),
      soldeInitial: donnees.get("soldeInitial") || 0,
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    if (v.code && (await prisma.compte.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code de compte est déjà utilise." } };
    }

    const cree = await prisma.$transaction(async (tx) => {
      const code = v.code ?? (await attribuerNumero(tx, "COMPTE"));
      return tx.compte.create({
        data: {
          code,
          libelle: v.libelle,
          type: v.type,
          banque: v.banque ?? null,
          numeroCompte: v.numeroCompte ?? null,
          soldeInitial: v.soldeInitial,
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Compte",
      entiteId: cree.id,
      session,
      resume: `Création du compte ${cree.code} — ${cree.libelle}.`,
    });

    revalidatePath("/finances/comptes");
    revalidatePath("/finances/tresorerie");
    return { ok: true, message: "Compte créé." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Mouvement de tresorerie (saisie generale)
// ===========================================================================

export async function creerMouvement(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("mouvement.creer");
    const analyse = schemaMouvement.safeParse({
      date: donnees.get("date") || new Date(),
      sens: donnees.get("sens"),
      montant: donnees.get("montant"),
      compteId: donnees.get("compteId"),
      nature: donnees.get("nature"),
      modePaiement: donnees.get("modePaiement"),
      reference: donnees.get("reference"),
      pieceVenteId: donnees.get("pieceVenteId"),
      tiersId: donnees.get("tiersId"),
      projetId: donnees.get("projetId"),
      libelle: donnees.get("libelle"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT", v.date);
      await tx.mouvement.create({
        data: {
          numero,
          date: v.date,
          sens: v.sens,
          montant: v.montant,
          compteId: v.compteId,
          nature: v.nature,
          modePaiement: v.modePaiement,
          reference: v.reference ?? null,
          pieceVenteId: v.pieceVenteId ?? null,
          tiersId: v.tiersId ?? null,
          projetId: v.projetId ?? null,
          libelle: v.libelle,
          creeParId: session.id,
        },
      });
      // Si le mouvement est impute a une facture, on recalcule son reglement.
      if (v.pieceVenteId) await recalculerReglementFacture(tx, v.pieceVenteId);
    });

    await tracer({
      action: "CREATION",
      entite: "Mouvement",
      session,
      resume: `Mouvement ${v.sens === "ENTREE" ? "+" : "−"}${v.montant} F CFA — ${v.libelle}.`,
    });

    revalidatePath("/finances/tresorerie");
    if (v.pieceVenteId) revalidatePath(`/commercial/factures/${v.pieceVenteId}`);
    return { ok: true, message: "Mouvement enregistré." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Encaissement d'une facture (saisie simplifiee)
//
// C'est l'application de la regle anti-double-saisie : on ne saisit JAMAIS un
// « regle » sur la facture. On enregistre l'argent recu en tresorerie, impute
// a la facture ; le statut de la facture se recalcule tout seul.
// ===========================================================================

export async function encaisserFacture(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("encaissement.creer");
    const analyse = schemaEncaissement.safeParse({
      pieceVenteId: donnees.get("pieceVenteId"),
      date: donnees.get("date") || new Date(),
      montant: donnees.get("montant"),
      compteId: donnees.get("compteId"),
      modePaiement: donnees.get("modePaiement"),
      reference: donnees.get("reference"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const facture = await prisma.pieceVente.findUnique({ where: { id: v.pieceVenteId } });
    if (!facture || (facture.type !== "FACTURE" && facture.type !== "FACTURE_ACOMPTE")) {
      return { message: "Facture introuvable." };
    }
    if (facture.statut === "ANNULEE" || facture.statut === "BROUILLON") {
      return { message: "Cette facture n'est pas encaissable dans son état actuel." };
    }

    // CA-01 : plafond ATOMIQUE. La lecture du reste dû et le contrôle sont
    // placés DANS la transaction, après prise du verrou d'écriture sur la
    // facture — deux encaissements concurrents sont ainsi sérialisés et le
    // second voit le premier. Réessai en cas de conflit de verrou SQLite.
    try {
      await executerAvecReessais(() =>
        prisma.$transaction(
          async (tx) => {
            const { reste } = await resteImputableVerrouille(tx, facture.id);
            if (v.montant > reste + 1) {
              throw new ErreurMetier(
                `Montant superieur au reste du (${reste} F CFA). Saisissez au plus le reste a payer.`,
                "montant",
              );
            }
            const numero = await attribuerNumero(tx, "MOUVEMENT", v.date);
            await tx.mouvement.create({
              data: {
                numero,
                date: v.date,
                sens: "ENTREE",
                montant: v.montant,
                compteId: v.compteId,
                nature: "ENCAISSEMENT_CLIENT",
                modePaiement: v.modePaiement,
                reference: v.reference ?? null,
                pieceVenteId: facture.id,
                tiersId: facture.clientId,
                projetId: facture.projetId,
                libelle: `Encaissement facture ${facture.numero}`,
                creeParId: session.id,
              },
            });
            await recalculerReglementFacture(tx, facture.id);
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
      resume: `Encaissement de ${v.montant} F CFA sur la facture ${facture.numero}.`,
    });

    revalidatePath(`/commercial/factures/${facture.id}`);
    revalidatePath("/commercial/factures");
    revalidatePath("/finances/tresorerie");
    return { ok: true, message: "Encaissement enregistré." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Annule un mouvement (ne le supprime pas) et recalcule la facture liee. */
export async function annulerMouvement(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("mouvement.annuler");
    const mouvement = await prisma.mouvement.findUnique({ where: { id } });
    if (!mouvement || mouvement.annuleLe) return { message: "Mouvement introuvable ou déjà annule." };

    await prisma.$transaction(async (tx) => {
      await tx.mouvement.update({ where: { id }, data: { annuleLe: new Date() } });
      if (mouvement.pieceVenteId) await recalculerReglementFacture(tx, mouvement.pieceVenteId);
      // Un mouvement lie a une depense remet la depense a l'etat approuve.
      if (mouvement.depenseId) {
        await tx.depense.update({ where: { id: mouvement.depenseId }, data: { statut: "APPROUVEE" } });
      }
    });

    await tracer({
      action: "ANNULATION",
      entite: "Mouvement",
      entiteId: id,
      session,
      resume: `Annulation du mouvement ${mouvement.numero} (${mouvement.montant} F CFA).`,
    });

    revalidatePath("/finances/tresorerie");
    if (mouvement.pieceVenteId) revalidatePath(`/commercial/factures/${mouvement.pieceVenteId}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Depenses et notes de frais
// ===========================================================================

export async function creerDepense(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("depense.creer");
    const analyse = schemaDepense.safeParse({
      type: donnees.get("type"),
      date: donnees.get("date") || new Date(),
      objet: donnees.get("objet"),
      categorie: donnees.get("categorie"),
      tiersId: donnees.get("tiersId"),
      projetId: donnees.get("projetId"),
      collaborateurId: donnees.get("collaborateurId"),
      assujettiTva: donnees.get("assujettiTva") === "on",
      tauxTva: donnees.get("tauxTva") || 0,
      montantHT: donnees.get("montantHT"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const t = calculerLigne(
      { quantite: 1, prixUnitaire: v.montantHT, remisePct: 0, tauxTva: v.tauxTva },
      v.assujettiTva,
    );

    const cree = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, v.type === "NOTE_FRAIS" ? "NOTE_FRAIS" : "DEPENSE", v.date);
      return tx.depense.create({
        data: {
          numero,
          type: v.type,
          date: v.date,
          objet: v.objet,
          categorie: v.categorie,
          tiersId: v.tiersId ?? null,
          projetId: v.projetId ?? null,
          collaborateurId: v.collaborateurId ?? null,
          statut: "SOUMISE",
          assujettiTva: v.assujettiTva,
          tauxTva: v.assujettiTva ? v.tauxTva : 0,
          montantHT: t.totalHT,
          montantTva: t.totalTva,
          montantTTC: t.totalTTC,
          creeParId: session.id,
        },
      });
    });

    await tracer({
      action: "CREATION",
      entite: "Depense",
      entiteId: cree.id,
      session,
      resume: `${v.type === "NOTE_FRAIS" ? "Note de frais" : "Depense"} ${cree.numero} — ${v.objet} (${t.totalTTC} F CFA).`,
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/finances/depenses");
  redirect(`/finances/dépenses?créée=${identifiant}`);
}

/**
 * CA-12 — Rattache une pièce justificative à une dépense. Intégré au système
 * documentaire existant (pas de second stockage) : le fichier est enregistré via
 * `enregistrerFichier` (allowlist + magic bytes), un `Document` est créé et
 * rattaché au même tiers/projet que la dépense, et son id est stocké dans
 * `Depense.justificatif`. La consultation réutilise `/api/documents/[id]` et
 * toutes ses protections (confidentialité, en-têtes, CSP).
 */
export async function attacherJustificatifDepense(
  depenseId: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("depense.modifier");
    const depense = await prisma.depense.findUnique({ where: { id: depenseId } });
    if (!depense) return { message: "Dépense introuvable." };

    const fichier = donnees.get("justificatif");
    if (!(fichier instanceof File) || fichier.size === 0) {
      return { erreurs: { justificatif: "Sélectionnez un fichier justificatif." } };
    }

    let enregistre;
    try {
      enregistre = await enregistrerFichier(fichier); // valide extension + magic bytes (AUD-011/CA-17)
    } catch (err) {
      return { erreurs: { justificatif: err instanceof Error ? err.message : "Fichier refusé." } };
    }

    const document = await prisma.document.create({
      data: {
        nom: `Justificatif ${depense.numero}`,
        fichier: enregistre.fichier,
        typeMime: enregistre.typeMime,
        tailleOctets: enregistre.tailleOctets,
        categorie: "AUTRE",
        confidentialite: "C1",
        tiersId: depense.tiersId,
        projetId: depense.projetId,
        collaborateurId: depense.collaborateurId,
        televersePar: session.id,
      },
    });
    await prisma.depense.update({ where: { id: depenseId }, data: { justificatif: document.id } });

    await tracer({
      action: "MODIFICATION",
      entite: "Depense",
      entiteId: depenseId,
      session,
      resume: `Justificatif rattaché à la dépense ${depense.numero} (document ${document.id}).`,
    });

    revalidatePath(`/finances/depenses`);
    return { ok: true, message: "Justificatif rattaché." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Approbation d'une depense — separation : approuveur distinct du saisisseur. */
export async function approuverDepense(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("depense.valider");
    const depense = await prisma.depense.findUnique({ where: { id } });
    if (!depense) return { message: "Dépense introuvable." };
    if (depense.statut !== "SOUMISE") return { message: "Seule une dépense soumise peut être approuvée." };

    if (depense.creeParId === session.id && !session.estSuperAdmin) {
      return { message: "Separation des taches : l'approbation doit être faite par une autre personne." };
    }

    await prisma.depense.update({
      where: { id },
      data: { statut: "APPROUVEE", approuveLe: new Date(), approuveParId: session.id },
    });

    await tracer({
      action: "VALIDATION",
      entite: "Depense",
      entiteId: id,
      session,
      resume: `Dépense ${depense.numero} approuvée.`,
    });

    revalidatePath("/finances/depenses");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function rejeterDepense(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("depense.valider");
    const depense = await prisma.depense.findUnique({ where: { id } });
    if (!depense) return { message: "Dépense introuvable." };

    await prisma.depense.update({ where: { id }, data: { statut: "REJETEE" } });
    await tracer({
      action: "ANNULATION",
      entite: "Depense",
      entiteId: id,
      session,
      resume: `Dépense ${depense.numero} rejetée.`,
    });
    revalidatePath("/finances/depenses");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Paiement d'une depense approuvee : cree le mouvement de sortie associe. */
export async function payerDepense(id: string, _etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("mouvement.creer");
    const depense = await prisma.depense.findUnique({ where: { id } });
    if (!depense) return { message: "Dépense introuvable." };
    if (depense.statut !== "APPROUVEE") {
      return { message: "Seule une dépense approuvée peut être payée." };
    }

    const compteId = String(donnees.get("compteId") ?? "");
    if (!compteId) return { erreurs: { compteId: "Choisissez un compte." } };
    const modePaiement = String(donnees.get("modePaiement") ?? "VIREMENT");
    const date = donnees.get("date") ? new Date(String(donnees.get("date"))) : new Date();

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT", date);
      await tx.mouvement.create({
        data: {
          numero,
          date,
          sens: "SORTIE",
          montant: depense.montantTTC,
          compteId,
          nature: depense.type === "NOTE_FRAIS" ? "NOTE_FRAIS" : "DEPENSE",
          modePaiement,
          depenseId: depense.id,
          tiersId: depense.tiersId,
          projetId: depense.projetId,
          libelle: `Paiement ${depense.type === "NOTE_FRAIS" ? "note de frais" : "depense"} ${depense.numero} — ${depense.objet}`,
          creeParId: session.id,
        },
      });
      await tx.depense.update({ where: { id }, data: { statut: "PAYEE" } });
    });

    await tracer({
      action: "VALIDATION",
      entite: "Depense",
      entiteId: id,
      session,
      resume: `Paiement de la dépense ${depense.numero} (${depense.montantTTC} F CFA).`,
    });

    revalidatePath("/finances/depenses");
    revalidatePath("/finances/tresorerie");
    return { ok: true, message: "Dépense payée." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
