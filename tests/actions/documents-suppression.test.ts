import { describe, it, expect, beforeAll, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { attribuerNumero } from "@/lib/numerotation";
import type { UtilisateurSession } from "@/lib/session";
import { preparerHarnais, sessionAvec, creerClientBrut } from "./_harnais";

const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});

import { supprimerDocument } from "@/app/(app)/documents/actions";

const uid = () => randomUUID().slice(0, 8);
async function docArchive(data: { projetId?: string; tiersId?: string; collaborateurId?: string }) {
  return prisma.document.create({
    data: {
      nom: `Justif ${uid()}`, fichier: `${uid()}.pdf`, typeMime: "application/pdf",
      tailleOctets: 10, confidentialite: "C1", archiveLe: new Date(), ...data,
    },
  });
}
async function projetAvecFacture() {
  const client = await creerClientBrut();
  const projet = await prisma.projet.create({ data: { code: `PRJ-D-${uid()}`, nom: "Projet doc" } });
  await prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, "FACTURE");
    await tx.pieceVente.create({
      data: { numero, type: "FACTURE", statut: "EMISE", clientId: client.id, projetId: projet.id, totalHT: 1000, totalTva: 0, totalTTC: 1000, totalBrutHT: 1000, creeParId: "x" },
    });
  });
  return projet;
}

beforeAll(preparerHarnais);

describe("supprimerDocument — protection des pièces probantes (CA-04)", () => {
  it("refuse la suppression d'un justificatif rattaché à un projet facturé", async () => {
    sessionActive.valeur = sessionAvec(["document.annuler", "document.administrer"]);
    const projet = await projetAvecFacture();
    const doc = await docArchive({ projetId: projet.id });
    const r = await supprimerDocument(doc.id);
    expect(r.ok).toBeUndefined();
    expect(r.message).toMatch(/pièce justificative|opération validée/i);
    // Aucun fichier détruit, ligne conservée.
    expect(await prisma.document.findUnique({ where: { id: doc.id } })).not.toBeNull();
  });

  it("refuse la suppression d'une pièce de dossier RH", async () => {
    sessionActive.valeur = sessionAvec(["document.annuler", "document.administrer"]);
    const col = await prisma.collaborateur.create({ data: { matricule: `COL-${uid()}`, nom: "X", prenom: "Y" } });
    const doc = await docArchive({ collaborateurId: col.id });
    const r = await supprimerDocument(doc.id);
    expect(r.ok).toBeUndefined();
    expect(await prisma.document.findUnique({ where: { id: doc.id } })).not.toBeNull();
  });

  it("refuse la purge à un profil non-administrateur de la GED", async () => {
    sessionActive.valeur = sessionAvec(["document.annuler"]); // pas document.administrer
    const doc = await docArchive({});
    const r = await supprimerDocument(doc.id);
    expect(r.ok).toBeUndefined();
    expect(r.message).toMatch(/administration de la GED/i);
    expect(await prisma.document.findUnique({ where: { id: doc.id } })).not.toBeNull();
  });

  it("autorise la purge d'un document non probant par l'administrateur GED", async () => {
    sessionActive.valeur = sessionAvec(["document.annuler", "document.administrer"]);
    const doc = await docArchive({});
    const r = await supprimerDocument(doc.id);
    expect(r.ok).toBe(true);
    expect(await prisma.document.findUnique({ where: { id: doc.id } })).toBeNull();
  });
});
