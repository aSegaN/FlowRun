import { describe, it, expect, beforeAll, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { UtilisateurSession } from "@/lib/session";
import { preparerHarnais, sessionAvec, formData, creerCompteBrut, creerFactureEmise } from "./_harnais";

/**
 * CA-05 / CA-13 — Double verrou RBAC : une action sensible vérifie le MODULE et
 * la permission côté serveur ; tout refus est JOURNALISÉ (ACCES_REFUSE). Prouvé
 * sur une action auparavant « silencieuse » (changerStatutRisque) et sur la
 * traçabilité d'un refus de module via encaisserFacture.
 */
const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});

import { changerStatutRisque } from "@/app/(app)/qhse/actions";
import { encaisserFacture } from "@/app/(app)/finances/actions";

const uid = () => randomUUID().slice(0, 8);
async function nbRefus() {
  return prisma.journalAudit.count({ where: { action: "ACCES_REFUSE" } });
}

beforeAll(preparerHarnais);

describe("double verrou RBAC + journalisation des refus (CA-05)", () => {
  it("changerStatutRisque : refusé si le module qhse est inaccessible, sans muter, et journalisé", async () => {
    const risque = await prisma.risque.create({ data: { numero: `RSQ-${uid()}`, libelle: "Chute", statut: "IDENTIFIE" } });

    // Permission présente MAIS module qhse absent → doit être refusé (CA-13 : pas de fail-open).
    sessionActive.valeur = sessionAvec(["risque.modifier"], new Set(["referentiels"]));
    const avant = await nbRefus();
    await changerStatutRisque(risque.id, "MAITRISE");

    const apres = await prisma.risque.findUniqueOrThrow({ where: { id: risque.id } });
    expect(apres.statut).toBe("IDENTIFIE"); // non muté
    expect(await nbRefus()).toBe(avant + 1); // refus journalisé
  });

  it("changerStatutRisque : appliqué quand module + permission sont présents", async () => {
    const risque = await prisma.risque.create({ data: { numero: `RSQ-${uid()}`, libelle: "Incendie", statut: "IDENTIFIE" } });
    sessionActive.valeur = sessionAvec(["risque.modifier"]); // tous modules
    await changerStatutRisque(risque.id, "MAITRISE");
    expect((await prisma.risque.findUniqueOrThrow({ where: { id: risque.id } })).statut).toBe("MAITRISE");
  });

  it("encaisserFacture : un refus de module est journalisé (couvre les ~98 gardes)", async () => {
    const compte = await creerCompteBrut();
    const f = await creerFactureEmise(100_000);
    sessionActive.valeur = sessionAvec(["encaissement.creer"], new Set(["finances"])); // module commercial absent
    const avant = await nbRefus();
    const r = await encaisserFacture({}, formData({ pieceVenteId: f.id, montant: 1_000, compteId: compte.id, modePaiement: "ESPECES" }));
    expect(r.message).toMatch(/module/i);
    expect(await nbRefus()).toBe(avant + 1);
  });
});
