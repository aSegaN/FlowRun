import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { filtreDocumentsAutorises } from "@/lib/autorisation";
import { REGISTRE_EXPORTS } from "@/lib/exports/registre";
import { versCsv } from "@/lib/export";
import { preparerHarnais, sessionAvec, sessionSuperAdmin } from "./_harnais";

/**
 * CA-03 — Le cloisonnement documentaire (C3 / dossiers RH) s'applique AUSSI aux
 * listes et aux exports, pas seulement à la consultation unitaire. On exerce le
 * vrai descripteur d'export (`REGISTRE_EXPORTS.documents`) et le vrai filtre.
 */
const uid = () => randomUUID().slice(0, 8);
const descripteur = REGISTRE_EXPORTS.documents!;

let normalNom = "", c3Nom = "", rhNom = "", salarie = "";

beforeAll(async () => {
  await preparerHarnais();
  const col = await prisma.collaborateur.create({ data: { matricule: `COL-${uid()}`, nom: "SECRET", prenom: "Salarie" } });
  salarie = "Salarie SECRET";
  normalNom = `Doc public ${uid()}`;
  c3Nom = `Doc secret ${uid()}`;
  rhNom = `Contrat RH ${uid()}`;
  await prisma.document.createMany({
    data: [
      { nom: normalNom, fichier: `${uid()}.pdf`, typeMime: "application/pdf", tailleOctets: 10, confidentialite: "C1" },
      { nom: c3Nom, fichier: `${uid()}.pdf`, typeMime: "application/pdf", tailleOctets: 10, confidentialite: "C3" },
      { nom: rhNom, fichier: `${uid()}.pdf`, typeMime: "application/pdf", tailleOctets: 10, confidentialite: "C1", collaborateurId: col.id },
    ],
  });
});

async function charger(session: Parameters<typeof descripteur.charger>[1]) {
  return descripteur.charger({}, session);
}
const noms = (lignes: Record<string, unknown>[]) => lignes.map((l) => String(l.nom));

describe("export documents — cloisonnement par session (CA-03)", () => {
  it("document.lire seul : ni C3 ni pièce RH, ni nom de salarié", async () => {
    const lignes = await charger(sessionAvec(["document.lire"]));
    const n = noms(lignes);
    expect(n).toContain(normalNom);
    expect(n).not.toContain(c3Nom);
    expect(n).not.toContain(rhNom);
    const csv = versCsv(descripteur.colonnes(sessionAvec(["document.lire"])), lignes);
    expect(csv).not.toContain(c3Nom);
    expect(csv).not.toContain(salarie);
  });

  it("dossier_rh.lire : voit la pièce RH (non-régression)", async () => {
    const n = noms(await charger(sessionAvec(["document.lire", "dossier_rh.lire"])));
    expect(n).toContain(rhNom);
    expect(n).not.toContain(c3Nom); // mais toujours pas le C3
  });

  it("document.administrer : voit le C3 (non-régression)", async () => {
    const n = noms(await charger(sessionAvec(["document.lire", "document.administrer"])));
    expect(n).toContain(c3Nom);
  });

  it("super administrateur : voit tout", async () => {
    const n = noms(await charger(sessionSuperAdmin()));
    expect(n).toEqual(expect.arrayContaining([normalNom, c3Nom, rhNom]));
  });

  it("le filtre Prisma exclut C3 et RH pour un profil document.lire", async () => {
    const où = filtreDocumentsAutorises(sessionAvec(["document.lire"]));
    const lignes = await prisma.document.findMany({ where: où });
    const n = lignes.map((d) => d.nom);
    expect(n).not.toContain(c3Nom);
    expect(n).not.toContain(rhNom);
  });
});
