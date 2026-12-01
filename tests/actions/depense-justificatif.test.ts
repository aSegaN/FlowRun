import { describe, it, expect, beforeAll, vi } from "vitest";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import type { UtilisateurSession } from "@/lib/session";
import { preparerHarnais, sessionAvec, formData } from "./_harnais";

// Stockage des justificatifs dans un dossier temporaire isolé.
process.env.FLOWRUN_DOCUMENTS_DIR = path.resolve(os.tmpdir(), "flowrun-justif-" + randomUUID().slice(0, 6));

const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});

import { attacherJustificatifDepense } from "@/app/(app)/finances/actions";

const uid = () => randomUUID().slice(0, 8);
async function creerDepense() {
  return prisma.depense.create({ data: { numero: `DEP-${uid()}`, objet: "Carburant", montantHT: 5000, montantTTC: 5000, statut: "SOUMISE" } });
}
function fichier(nom: string, octets: Buffer, type: string) {
  const fd = formData({});
  fd.set("justificatif", new File([octets], nom, { type }));
  return fd;
}

beforeAll(preparerHarnais);

describe("attacherJustificatifDepense — intégration au système documentaire (CA-12)", () => {
  it("rattache un justificatif PDF : crée un Document et le lie à la dépense", async () => {
    sessionActive.valeur = sessionAvec(["depense.modifier"]);
    const dep = await creerDepense();
    const r = await attacherJustificatifDepense(dep.id, {}, fichier("recu.pdf", Buffer.from("%PDF-1.7\n%demo"), "application/pdf"));
    expect(r.ok).toBe(true);

    const apres = await prisma.depense.findUniqueOrThrow({ where: { id: dep.id } });
    expect(apres.justificatif).toBeTruthy();
    const doc = await prisma.document.findUnique({ where: { id: apres.justificatif! } });
    expect(doc).not.toBeNull();
    expect(doc!.nom).toContain(dep.numero);
  });

  it("refuse un fichier dont le contenu trahit l'extension (magic bytes)", async () => {
    sessionActive.valeur = sessionAvec(["depense.modifier"]);
    const dep = await creerDepense();
    const r = await attacherJustificatifDepense(dep.id, {}, fichier("faux.pdf", Buffer.from("ceci n'est pas un pdf"), "application/pdf"));
    expect(r.ok).toBeUndefined();
    expect(r.erreurs?.justificatif).toBeTruthy();
    expect((await prisma.depense.findUniqueOrThrow({ where: { id: dep.id } })).justificatif).toBeNull();
  });

  it("refuse sans la permission depense.modifier", async () => {
    sessionActive.valeur = sessionAvec([]);
    const dep = await creerDepense();
    const r = await attacherJustificatifDepense(dep.id, {}, fichier("recu.pdf", Buffer.from("%PDF-1.7"), "application/pdf"));
    expect(r.message).toMatch(/autorisation/i);
  });
});
