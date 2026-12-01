import { describe, it, expect, beforeAll, vi } from "vitest";
import { montantRegleFacture } from "@/lib/reglement";
import type { UtilisateurSession } from "@/lib/session";
import {
  preparerHarnais, sessionAvec, formData, creerCompteBrut, creerFactureEmise,
} from "./_harnais";

// Session pilotée + neutralisation du plomberie Next (CA-06).
const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});

// Importé APRÈS les mocks.
import { encaisserFacture } from "@/app/(app)/finances/actions";

const PERMS = ["encaissement.creer"];
beforeAll(preparerHarnais);

describe("encaisserFacture — server action réelle (CA-01)", () => {
  it("accepte un encaissement dans la limite du reste dû", async () => {
    sessionActive.valeur = sessionAvec(PERMS);
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    const r = await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 60_000, compteId: compte.id, modePaiement: "ESPECES" }));
    expect(r.ok).toBe(true);
    expect(await montantRegleFacture(f.id)).toBe(60_000);
  });

  it("refuse un montant supérieur au reste dû (plafond)", async () => {
    sessionActive.valeur = sessionAvec(PERMS);
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    const r = await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 150_000, compteId: compte.id, modePaiement: "ESPECES" }));
    expect(r.ok).toBeUndefined();
    expect(r.erreurs?.montant).toMatch(/reste du/i);
    expect(await montantRegleFacture(f.id)).toBe(0);
  });

  it("refuse sans la permission encaissement.creer (RBAC serveur)", async () => {
    sessionActive.valeur = sessionAvec([]); // modules OK, permission absente
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    const r = await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 1_000, compteId: compte.id, modePaiement: "ESPECES" }));
    expect(r.message).toMatch(/autorisation/i);
    expect(await montantRegleFacture(f.id)).toBe(0);
  });

  it("refuse si le module commercial est inaccessible", async () => {
    sessionActive.valeur = sessionAvec(["encaissement.creer"], new Set(["finances"]));
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    const r = await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 1_000, compteId: compte.id, modePaiement: "ESPECES" }));
    expect(r.message).toMatch(/module/i);
  });

  it("4 encaissements concurrents de 100 000 sur une facture de 100 000 → 1 seul règlement (CA-01/CA-09)", async () => {
    sessionActive.valeur = sessionAvec(PERMS);
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);

    const resultats = await Promise.all(
      Array.from({ length: 4 }, () =>
        encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 100_000, compteId: compte.id, modePaiement: "ESPECES" })),
      ),
    );

    const succes = resultats.filter((r) => r.ok).length;
    expect(succes).toBe(1); // exactement un succès, trois refus
    // Invariante : jamais plus que le TTC imputé.
    expect(await montantRegleFacture(f.id)).toBe(100_000);
  }, 30_000);
});
