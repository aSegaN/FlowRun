import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma, preparerBaseTest, creerProjet } from "./support";
import { attribuerNumero } from "@/lib/numerotation";
import { criticite, niveauCriticite } from "@/lib/qhse";
import { stockArticle } from "@/lib/niveaux-stock";

const uid = () => randomUUID().slice(0, 8);
beforeAll(preparerBaseTest);

/**
 * Chaîne 5 — Incident QHSE → action corrective → vérification → clôture.
 * Chaîne 4 — Stock : entrée/sortie → niveau de stock.
 */

describe("chaîne QHSE : incident → action corrective → clôture", () => {
  it("lie une action à un incident, la fait vérifier puis clôture l'incident", async () => {
    const incident = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "INCIDENT");
      return tx.incident.create({
        data: {
          numero, nature: "ACCIDENT", gravite: "GRAVE", statut: "DECLARE",
          titre: "Chute de hauteur", description: "Opérateur tombé d'un pylône.", creeParId: "usr-qhse",
        },
      });
    });
    expect(incident.numero).toMatch(/^INC-\d{4}-\d{4}$/);

    const action = await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "ACTION");
      return tx.actionCorrective.create({
        data: { numero, libelle: "Installer une ligne de vie", incidentId: incident.id, statut: "A_FAIRE" },
      });
    });

    // Analyse → traitement, action menée jusqu'à vérifiée.
    await prisma.incident.update({ where: { id: incident.id }, data: { statut: "EN_ANALYSE" } });
    await prisma.actionCorrective.update({ where: { id: action.id }, data: { statut: "EN_COURS" } });
    await prisma.actionCorrective.update({
      where: { id: action.id }, data: { statut: "FAITE", dateRealisation: new Date() },
    });
    await prisma.actionCorrective.update({ where: { id: action.id }, data: { statut: "VERIFIEE" } });
    const incidentClos = await prisma.incident.update({ where: { id: incident.id }, data: { statut: "CLOTURE" } });

    const actionFinale = await prisma.actionCorrective.findUniqueOrThrow({ where: { id: action.id } });
    expect(actionFinale.statut).toBe("VERIFIEE");
    expect(actionFinale.incidentId).toBe(incident.id);
    expect(incidentClos.statut).toBe("CLOTURE");

    // Suppression de l'incident : l'action liée est supprimée en cascade (pas d'orphelin).
    await prisma.incident.delete({ where: { id: incident.id } });
    expect(await prisma.actionCorrective.findUnique({ where: { id: action.id } })).toBeNull();
  });

  it("classe la criticité d'un risque de façon cohérente", () => {
    expect(criticite(3, 4)).toBe(12);
    const n = niveauCriticite(criticite(4, 4));
    expect(["ELEVE", "MAJEUR"]).toContain(n);
  });
});

describe("chaîne stock : entrée/sortie → niveau de stock", () => {
  it("calcule un niveau de stock net = entrées − sorties par magasin", async () => {
    const projet = await creerProjet();
    const article = await prisma.article.create({ data: { code: `ART-${uid()}`, libelle: "Câble 25mm²" } });
    const magasin = await prisma.magasin.create({ data: { code: `MAG-${uid()}`, libelle: "Dépôt Dakar" } });

    async function mouvement(type: "ENTREE" | "SORTIE", quantite: number) {
      return prisma.$transaction(async (tx) => {
        const numero = await attribuerNumero(tx, "MOUVEMENT_STOCK");
        return tx.mouvementStock.create({
          data: { numero, type, articleId: article.id, magasinId: magasin.id, quantite, projetId: projet.id },
        });
      });
    }

    await mouvement("ENTREE", 100);
    await mouvement("SORTIE", 30);
    await mouvement("SORTIE", 15);

    const niveaux = await stockArticle(article.id);
    expect(niveaux.get(magasin.id)).toBe(55); // 100 − 30 − 15
  });
});
