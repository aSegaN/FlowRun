import { describe, it, expect, beforeAll, vi } from "vitest";
import { montantPayeFacture } from "@/lib/paiement-achat";
import type { UtilisateurSession } from "@/lib/session";
import { preparerHarnais, sessionAvec, formData, creerCompteBrut, creerFactureFournisseurAPayer } from "./_harnais";

const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});

import { payerFournisseur } from "@/app/(app)/achats/actions";

const PERMS = ["mouvement.creer"];
beforeAll(preparerHarnais);

describe("payerFournisseur — server action réelle (CA-01, décaissement)", () => {
  it("accepte un paiement dans la limite du reste dû", async () => {
    sessionActive.valeur = sessionAvec(PERMS);
    const compte = await creerCompteBrut();
    const f = await creerFactureFournisseurAPayer(100_000);
    const r = await payerFournisseur({}, formData({ pieceAchatId: f.id, montant: 40_000, compteId: compte.id, modePaiement: "VIREMENT" }));
    expect(r.ok).toBe(true);
    expect(await montantPayeFacture(f.id)).toBe(40_000);
  });

  it("refuse un paiement supérieur au reste dû", async () => {
    sessionActive.valeur = sessionAvec(PERMS);
    const compte = await creerCompteBrut();
    const f = await creerFactureFournisseurAPayer(100_000);
    const r = await payerFournisseur({}, formData({ pieceAchatId: f.id, montant: 150_000, compteId: compte.id, modePaiement: "VIREMENT" }));
    expect(r.erreurs?.montant).toMatch(/reste du/i);
    expect(await montantPayeFacture(f.id)).toBe(0);
  });

  it("4 paiements concurrents de 100 000 sur une facture de 100 000 → 1 seul décaissement", async () => {
    sessionActive.valeur = sessionAvec(PERMS);
    const compte = await creerCompteBrut();
    const f = await creerFactureFournisseurAPayer(100_000);
    const resultats = await Promise.all(
      Array.from({ length: 4 }, () =>
        payerFournisseur({}, formData({ pieceAchatId: f.id, montant: 100_000, compteId: compte.id, modePaiement: "VIREMENT" })),
      ),
    );
    expect(resultats.filter((r) => r.ok).length).toBe(1);
    expect(await montantPayeFacture(f.id)).toBe(100_000);
  }, 30_000);
});
