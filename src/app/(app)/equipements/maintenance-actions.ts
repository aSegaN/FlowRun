"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation, controleSeparationDesTaches } from "@/lib/autorisation";
import { attribuerNumero } from "@/lib/numerotation";
import { tracer } from "@/lib/audit";
import {
  schemaDeclarationMaintenance,
  schemaCompteRenduMaintenance,
  erreursDeChamps,
  LIBELLE_TYPE_MAINTENANCE,
} from "@/lib/validation";

export type EtatMaintenance = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

const OUVERTS = ["PLANIFIEE", "REALISEE"];

function rafraichir(equipementId: string) {
  revalidatePath("/equipements");
  revalidatePath(`/équipements/${equipementId}`);
}

/**
 * Déclare une maintenance : l'équipement passe « En maintenance » et son état
 * d'avant est mémorisé pour être restauré à la validation. Une seule fiche
 * ouverte à la fois par équipement.
 */
export async function declarerMaintenance(
  equipementId: string,
  _etat: EtatMaintenance,
  donnees: FormData,
): Promise<EtatMaintenance> {
  try {
    const session = await exigerPermissionAction("equipement.modifier");
    const analyse = schemaDeclarationMaintenance.safeParse({
      type: donnees.get("type"),
      datePrevue: donnees.get("datePrevue"),
      intervenant: donnees.get("intervenant"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const equipement = await prisma.equipement.findUnique({ where: { id: equipementId } });
    if (!equipement) return { message: "Équipement introuvable." };

    const ouverte = await prisma.maintenanceEquipement.findFirst({
      where: { equipementId, statut: { in: OUVERTS } },
    });
    if (ouverte) {
      return { message: "Une fiche de maintenance est déjà ouverte pour cet équipement." };
    }

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MAINTENANCE");
      await tx.maintenanceEquipement.create({
        data: {
          numero,
          equipementId,
          type: v.type,
          datePrevue: v.datePrevue ?? equipement.prochaineMaintenance ?? new Date(),
          intervenant: v.intervenant ?? null,
          etatAvant: equipement.etat,
          statut: "PLANIFIEE",
          creeParId: session.id,
        },
      });
      // L'équipement part « en maintenance » : il ne peut plus être exploité
      // tant que la fiche n'est pas validée.
      if (equipement.etat !== "MAINTENANCE") {
        await tx.equipement.update({ where: { id: equipementId }, data: { etat: "MAINTENANCE" } });
      }
    });

    await tracer({
      action: "CREATION",
      entite: "MaintenanceEquipement",
      entiteId: equipementId,
      session,
      resume: `Maintenance déclarée (${LIBELLE_TYPE_MAINTENANCE[v.type] ?? v.type}) — ${equipement.code}.`,
    });
    rafraichir(equipementId);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Renseigne le compte rendu d'intervention : la fiche passe « réalisée ». */
export async function enregistrerCompteRendu(
  maintenanceId: string,
  _etat: EtatMaintenance,
  donnees: FormData,
): Promise<EtatMaintenance> {
  try {
    const session = await exigerPermissionAction("equipement.modifier");
    const analyse = schemaCompteRenduMaintenance.safeParse({
      dateRealisation: donnees.get("dateRealisation"),
      compteRendu: donnees.get("compteRendu"),
      resultat: donnees.get("resultat"),
      prochaineEcheance: donnees.get("prochaineEcheance"),
      cout: donnees.get("cout"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const fiche = await prisma.maintenanceEquipement.findUnique({ where: { id: maintenanceId } });
    if (!fiche) return { message: "Fiche de maintenance introuvable." };
    if (!OUVERTS.includes(fiche.statut)) return { message: "Cette fiche n'est plus modifiable." };

    await prisma.maintenanceEquipement.update({
      where: { id: maintenanceId },
      data: {
        dateRealisation: v.dateRealisation,
        compteRendu: v.compteRendu,
        resultat: v.resultat,
        prochaineEcheance: v.prochaineEcheance ?? null,
        cout: v.cout ?? null,
        statut: "REALISEE",
      },
    });

    await tracer({
      action: "MODIFICATION",
      entite: "MaintenanceEquipement",
      entiteId: fiche.equipementId,
      session,
      resume: `Compte rendu de maintenance ${fiche.numero} enregistré (${v.resultat}).`,
    });
    rafraichir(fiche.equipementId);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/**
 * Valide la fiche. Séparation des tâches : le valideur doit être différent du
 * déclarant. À la validation, l'équipement quitte « en maintenance » : conforme
 * → retour à son état d'avant et échéance repoussée ; non conforme → hors
 * service. C'est la preuve qui permet de resortir l'équipement du statut.
 */
export async function validerMaintenance(
  maintenanceId: string,
  _etat: EtatMaintenance,
  _donnees: FormData,
): Promise<EtatMaintenance> {
  try {
    const session = await exigerPermissionAction("equipement.valider");
    const fiche = await prisma.maintenanceEquipement.findUnique({ where: { id: maintenanceId } });
    if (!fiche) return { message: "Fiche de maintenance introuvable." };
    if (fiche.statut !== "REALISEE") {
      return { message: "Renseignez d'abord le compte rendu avant de valider." };
    }

    const separation = controleSeparationDesTaches(session, fiche.creeParId);
    if (!separation.conforme) return { message: separation.message };

    const nouvelEtat =
      fiche.resultat === "NON_CONFORME" ? "HORS_SERVICE" : fiche.etatAvant ?? "DISPONIBLE";

    await prisma.$transaction(async (tx) => {
      await tx.maintenanceEquipement.update({
        where: { id: maintenanceId },
        data: { statut: "VALIDEE", valideParId: session.id, valideLe: new Date() },
      });
      await tx.equipement.update({
        where: { id: fiche.equipementId },
        data: {
          etat: nouvelEtat,
          prochaineMaintenance: fiche.prochaineEcheance ?? undefined,
        },
      });
    });

    await tracer({
      action: "VALIDATION",
      entite: "MaintenanceEquipement",
      entiteId: fiche.equipementId,
      session,
      resume: `Maintenance ${fiche.numero} validée (${fiche.resultat ?? "—"}) — équipement ${nouvelEtat === "HORS_SERVICE" ? "mis hors service" : "remis en service"}.`,
      details: separation.message,
    });
    rafraichir(fiche.equipementId);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Annule une fiche ouverte et rend l'équipement à son état d'avant. */
export async function annulerMaintenance(
  maintenanceId: string,
  _etat: EtatMaintenance,
  _donnees: FormData,
): Promise<EtatMaintenance> {
  try {
    const session = await exigerPermissionAction("equipement.modifier");
    const fiche = await prisma.maintenanceEquipement.findUnique({ where: { id: maintenanceId } });
    if (!fiche) return { message: "Fiche de maintenance introuvable." };
    if (!OUVERTS.includes(fiche.statut)) return { message: "Cette fiche ne peut plus être annulée." };

    await prisma.$transaction(async (tx) => {
      await tx.maintenanceEquipement.update({
        where: { id: maintenanceId },
        data: { statut: "ANNULEE" },
      });
      const equipement = await tx.equipement.findUnique({ where: { id: fiche.equipementId } });
      if (equipement?.etat === "MAINTENANCE") {
        await tx.equipement.update({
          where: { id: fiche.equipementId },
          data: { etat: fiche.etatAvant ?? "DISPONIBLE" },
        });
      }
    });

    await tracer({
      action: "ANNULATION",
      entite: "MaintenanceEquipement",
      entiteId: fiche.equipementId,
      session,
      resume: `Fiche de maintenance ${fiche.numero} annulée.`,
    });
    rafraichir(fiche.equipementId);
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
