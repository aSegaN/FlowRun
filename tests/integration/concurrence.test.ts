import { describe, it, expect, beforeAll } from "vitest";
import { prisma, preparerBaseTest, creerClient } from "./support";
import { attribuerNumero } from "@/lib/numerotation";
import { executerAvecReessais } from "@/lib/concurrence";

/**
 * AUD-007 / CA-09 — Concurrence RÉELLE (sans `connection_limit=1`). Le pool est
 * multi-connexions comme en exploitation ; la résistance aux verrous SQLite
 * repose sur le réessai applicatif (`executerAvecReessais`), pas sur une
 * sérialisation artificielle. La numérotation est une obligation fiscale :
 * aucun doublon, aucun trou, même sous charge parallèle.
 *
 * Le plafond de règlement sous concurrence est prouvé directement sur la server
 * action réelle dans `tests/actions/finances-encaissement.test.ts` (CA-01).
 */
beforeAll(preparerBaseTest);

const anneeCourante = new Date().getUTCFullYear();
/** Attribution réelle, dans sa transaction, avec réessai sur conflit de verrou.
 * Budget de réessai large : sous SQLite les écritures se sérialisent, le réessai
 * absorbe les `SQLITE_BUSY` le temps que la transaction détentrice commite. */
const attribuer = (typeCode: string) =>
  executerAvecReessais(
    () => prisma.$transaction((tx) => attribuerNumero(tx, typeCode), { maxWait: 15_000, timeout: 15_000 }),
    25,
  );

async function dernierCompteur(typeCode: string, annee: number): Promise<number> {
  const s = await prisma.sequence.findUnique({ where: { typeCode_annee: { typeCode, annee } } });
  return s?.dernier ?? 0;
}

describe("numérotation sous concurrence réelle (AUD-007 / CA-09)", () => {
  it("attribue 5 numéros en parallèle sans doublon ni trou", async () => {
    const avant = await dernierCompteur("PROFORMA", anneeCourante);
    const numeros = await Promise.all(Array.from({ length: 5 }, () => attribuer("PROFORMA")));

    expect(new Set(numeros).size).toBe(5); // aucun doublon
    const apres = await dernierCompteur("PROFORMA", anneeCourante);
    expect(apres).toBe(avant + 5); // séquence avancée d'exactement 5 (pas de trou)

    const suffixes = numeros.map((n) => Number(n.split("-").pop())).sort((a, b) => a - b);
    expect(suffixes[0]).toBe(avant + 1);
    expect(suffixes[4]).toBe(avant + 5);
    for (let i = 1; i < suffixes.length; i++) expect(suffixes[i]).toBe(suffixes[i - 1]! + 1);
  }, 30_000);

  it("garantit l'unicité quand la numérotation accompagne une création en parallèle", async () => {
    const client = await creerClient();
    const resultats = await Promise.all(
      Array.from({ length: 5 }, (_v, i) =>
        executerAvecReessais(() =>
          prisma.$transaction(
            async (tx) => {
              const numero = await attribuerNumero(tx, "COMMANDE_CLIENT");
              return tx.pieceVente.create({
                data: {
                  numero, type: "COMMANDE", statut: "CONFIRMEE", clientId: client.id,
                  totalHT: 1000 * (i + 1), totalTva: 0, totalTTC: 1000 * (i + 1), creeParId: "x",
                },
              });
            },
            { maxWait: 15_000, timeout: 15_000 },
          ),
          25,
        ),
      ),
    );
    expect(new Set(resultats.map((p) => p.numero)).size).toBe(5); // contrainte @unique jamais violée
  }, 30_000);
});
