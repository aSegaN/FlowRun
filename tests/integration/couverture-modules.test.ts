import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma, preparerBaseTest, creerCollaborateur, sessionFactice } from "./support";
import { REGISTRE_EXPORTS, ENTITES_EXPORTABLES } from "@/lib/exports/registre";
import { versCsv } from "@/lib/export";
import { joursOuvres, etatHabilitation } from "@/lib/rh";

const uid = () => randomUUID().slice(0, 8);
beforeAll(preparerBaseTest);

/**
 * Vague 4 — Couverture par module. Complète les 5 chaînes (commercial, achats,
 * projet, QHSE, stock) par : (A) la preuve que CHAQUE entité exportable a une
 * voie d'export câblée, (B) le cycle de vie des modules référentiels, RH et
 * maintenance.
 */

describe("export : voie de sortie câblée pour chaque module (CRUD→export)", () => {
  const session = sessionFactice({
    estSuperAdmin: true,
    modules: new Set(["administration", "referentiels", "documents", "commercial", "achats",
      "finances", "rapports", "projets", "rh", "qhse", "stocks"]),
  });

  it("expose un jeu d'entités exportables couvrant les modules clés", () => {
    expect(ENTITES_EXPORTABLES.length).toBeGreaterThanOrEqual(12);
    for (const attendu of ["tiers", "sites", "collaborateurs", "projets", "documents", "audit"]) {
      expect(ENTITES_EXPORTABLES).toContain(attendu);
    }
  });

  it("chaque descripteur produit un en-tête CSV valide (BOM + colonnes)", () => {
    for (const entite of ENTITES_EXPORTABLES) {
      const d = REGISTRE_EXPORTS[entite]!;
      expect(d.titre.length).toBeGreaterThan(0);
      expect(d.permission).toMatch(/\.(lire|exporter)$/);
      const colonnes = d.colonnes(session);
      expect(colonnes.length).toBeGreaterThan(0);
      const csv = versCsv(colonnes, []);
      expect(csv.startsWith("﻿")).toBe(true); // BOM UTF-8
      expect(csv).toContain(colonnes[0]!.entete);
    }
  });
});

describe("module Référentiels : création → export de bout en bout", () => {
  it("crée un tiers puis le retrouve dans l'export CSV", async () => {
    const code = `CLI-COUV-${uid()}`;
    await prisma.tiers.create({ data: { code, natures: "CLIENT", raisonSociale: "Couverture SARL" } });
    const d = REGISTRE_EXPORTS.tiers!;
    const sessionAdmin = sessionFactice({ estSuperAdmin: true });
    const lignes = await d.charger({}, sessionAdmin);
    const csv = versCsv(d.colonnes(sessionAdmin), lignes);
    expect(csv).toContain(code);
    expect(csv).toContain("Couverture SARL");
  });
});

describe("module Équipements : cycle de maintenance", () => {
  it("planifie puis valide une maintenance", async () => {
    const eq = await prisma.equipement.create({ data: { code: `EQP-${uid()}`, libelle: "Groupe électrogène" } });
    const maint = await prisma.maintenanceEquipement.create({
      data: { numero: `MNT-COUV-${uid()}`, equipementId: eq.id, statut: "PLANIFIEE" },
    });
    await prisma.maintenanceEquipement.update({ where: { id: maint.id }, data: { statut: "REALISEE" } });
    const validee = await prisma.maintenanceEquipement.update({
      where: { id: maint.id }, data: { statut: "VALIDEE" },
    });
    expect(validee.statut).toBe("VALIDEE");
    expect(validee.equipementId).toBe(eq.id);
  });
});

describe("module RH : absences, feuilles de temps, habilitations", () => {
  it("calcule les jours ouvrés et déroule une demande d'absence", async () => {
    // Lun. 2 nov. 2026 → ven. 6 nov. 2026 = 5 jours ouvrés.
    expect(joursOuvres(new Date("2026-11-02"), new Date("2026-11-06"))).toBe(5);
    // Week-end exclu.
    expect(joursOuvres(new Date("2026-11-07"), new Date("2026-11-08"))).toBe(0);

    const collaborateur = await creerCollaborateur();
    const absence = await prisma.absence.create({
      data: {
        collaborateurId: collaborateur.id, type: "CONGE",
        dateDebut: new Date("2026-11-02"), dateFin: new Date("2026-11-06"),
        nbJours: 5, statut: "DEMANDEE",
      },
    });
    const approuvee = await prisma.absence.update({
      where: { id: absence.id }, data: { statut: "APPROUVEE", approuveLe: new Date() },
    });
    expect(approuvee.statut).toBe("APPROUVEE");
  });

  it("classe l'état d'une habilitation selon l'échéance", async () => {
    const collaborateur = await creerCollaborateur();
    await prisma.habilitation.create({
      data: { collaborateurId: collaborateur.id, libelle: "Travail en hauteur", type: "HABILITATION" },
    });
    const futur = new Date(Date.now() + 365 * 86400000);
    const bientot = new Date(Date.now() + 30 * 86400000);
    const passe = new Date(Date.now() - 86400000);
    expect(etatHabilitation(futur)).toBe("VALIDE");
    expect(etatHabilitation(bientot)).toBe("BIENTOT");
    expect(etatHabilitation(passe)).toBe("EXPIREE");
    expect(etatHabilitation(null)).toBe("PERMANENTE");
  });
});
