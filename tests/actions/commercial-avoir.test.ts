import { describe, it, expect, beforeAll, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { montantRegleFacture } from "@/lib/reglement";
import type { UtilisateurSession } from "@/lib/session";
import { preparerHarnais, sessionAvec, formData, creerCompteBrut, creerFactureEmise } from "./_harnais";

const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});

import { creerAvoir } from "@/app/(app)/commercial/actions";
import { encaisserFacture } from "@/app/(app)/finances/actions";

async function nbAvoirs(factureId: string) {
  return prisma.pieceVente.count({ where: { pieceSourceId: factureId, type: "AVOIR", statut: { not: "ANNULE" } } });
}

beforeAll(preparerHarnais);

describe("creerAvoir — plafond sur le reste imputable (CA-02)", () => {
  it("accepte un 1er avoir total, refuse le 2e sur une facture non encaissée", async () => {
    sessionActive.valeur = sessionAvec(["facture.annuler"]);
    const f = await creerFactureEmise(100_000);

    const r1 = await creerAvoir(f.id, {}, formData({ motif: "Geste commercial", mode: "TOTAL" }));
    expect(r1.ok).toBe(true);

    const r2 = await creerAvoir(f.id, {}, formData({ motif: "Doublon", mode: "TOTAL" }));
    expect(r2.ok).toBeUndefined();
    expect(r2.erreurs?.montantTTC ?? r2.message).toBeTruthy();

    expect(await nbAvoirs(f.id)).toBe(1);
    expect(await montantRegleFacture(f.id)).toBe(100_000); // imputé = TTC, jamais 200 000
  });

  it("refuse un avoir sur une facture déjà soldée par encaissement (règle conservatrice)", async () => {
    sessionActive.valeur = sessionAvec(["encaissement.creer", "facture.annuler"]);
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    const enc = await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 100_000, compteId: compte.id, modePaiement: "ESPECES" }));
    expect(enc.ok).toBe(true);

    const r = await creerAvoir(f.id, {}, formData({ motif: "Avoir post-paiement", mode: "TOTAL" }));
    expect(r.ok).toBeUndefined();
    expect(r.erreurs?.montantTTC).toMatch(/soldée|remboursement/i);

    expect(await nbAvoirs(f.id)).toBe(0);
    expect(await montantRegleFacture(f.id)).toBe(100_000);
  });

  it("partiel : plafonne un avoir au reste imputable après un encaissement partiel", async () => {
    sessionActive.valeur = sessionAvec(["encaissement.creer", "facture.annuler"]);
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 70_000, compteId: compte.id, modePaiement: "ESPECES" }));

    // reste imputable = 30 000 ; un avoir de 50 000 est refusé…
    const trop = await creerAvoir(f.id, {}, formData({ motif: "Trop", mode: "PARTIEL", montantTTC: 50_000 }));
    expect(trop.ok).toBeUndefined();
    // …un avoir de 30 000 passe.
    const ok = await creerAvoir(f.id, {}, formData({ motif: "Reste", mode: "PARTIEL", montantTTC: 30_000 }));
    expect(ok.ok).toBe(true);

    expect(await montantRegleFacture(f.id)).toBe(100_000); // 70 000 encaissés + 30 000 avoir = TTC
  });
});
