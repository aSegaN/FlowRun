import { describe, it, expect } from "vitest";
import { PrismaClient } from "@prisma/client";
import { attribuerNumero, TYPES_PIECES } from "@/lib/numerotation";

const prisma = new PrismaClient();

/**
 * Les numeros de piece sont une obligation fiscale : sequence continue, sans
 * trou ni doublon. Ces tests s'executent sur la base de developpement, mais
 * chaque scenario tourne dans une transaction volontairement annulee : rien
 * n'est conserve, et les compteurs reels ne bougent pas.
 */
const ANNULATION = "ANNULATION_TEST";

async function dansTransactionAnnulee<T>(
  travail: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  let resultat!: T;
  try {
    await prisma.$transaction(async (tx) => {
      resultat = await travail(tx);
      throw new Error(ANNULATION);
    });
  } catch (e) {
    if ((e as Error).message !== ANNULATION) throw e;
  }
  return resultat;
}

describe("numerotation des pieces", () => {
  it("respecte le format PREFIXE-ANNEE-NNNN pour les pieces annualisees", async () => {
    const numero = await dansTransactionAnnulee((tx) => attribuerNumero(tx, "FACTURE"));
    const annee = new Date().getUTCFullYear();
    expect(numero).toMatch(new RegExp(`^FAC-${annee}-\\d{4}$`));
  });

  it("omet l'annee pour les codes de referentiel", async () => {
    const numero = await dansTransactionAnnulee((tx) => attribuerNumero(tx, "CLIENT"));
    expect(numero).toMatch(/^CLI-\d{4}$/);
  });

  it("incremente sans trou sur une serie d'attributions", async () => {
    const numeros = await dansTransactionAnnulee(async (tx) => {
      const liste: string[] = [];
      for (let i = 0; i < 25; i++) liste.push(await attribuerNumero(tx, "DEVIS"));
      return liste;
    });

    expect(new Set(numeros).size).toBe(25);

    const suffixes = numeros.map((n) => Number(n.split("-").pop()));
    for (let i = 1; i < suffixes.length; i++) {
      expect(suffixes[i]).toBe(suffixes[i - 1]! + 1);
    }
  });

  it("maintient des series independantes par type de piece", async () => {
    const { facture, devis, avoir } = await dansTransactionAnnulee(async (tx) => ({
      facture: await attribuerNumero(tx, "FACTURE"),
      devis: await attribuerNumero(tx, "DEVIS"),
      avoir: await attribuerNumero(tx, "AVOIR"),
    }));
    expect(facture.startsWith("FAC-")).toBe(true);
    expect(devis.startsWith("DEV-")).toBe(true);
    expect(avoir.startsWith("AV-")).toBe(true);
  });

  it("separe les series par annee", async () => {
    const { precedent, courant } = await dansTransactionAnnulee(async (tx) => ({
      precedent: await attribuerNumero(tx, "FACTURE", new Date("2025-06-15T00:00:00Z")),
      courant: await attribuerNumero(tx, "FACTURE", new Date("2026-06-15T00:00:00Z")),
    }));
    expect(precedent).toContain("-2025-");
    expect(courant).toContain("-2026-");
  });

  it("n'avance pas le compteur quand la transaction echoue", async () => {
    const avant = await prisma.sequence.findUnique({
      where: { typeCode_annee: { typeCode: "FACTURE", annee: new Date().getUTCFullYear() } },
    });

    await dansTransactionAnnulee(async (tx) => {
      await attribuerNumero(tx, "FACTURE");
      await attribuerNumero(tx, "FACTURE");
      return null;
    });

    const apres = await prisma.sequence.findUnique({
      where: { typeCode_annee: { typeCode: "FACTURE", annee: new Date().getUTCFullYear() } },
    });

    // C'est la garantie « pas de trou » : un echec de creation de piece ne
    // consomme aucun numero.
    expect(apres?.dernier ?? 0).toBe(avant?.dernier ?? 0);
  });

  it("refuse un type de piece inconnu", async () => {
    await expect(
      dansTransactionAnnulee((tx) => attribuerNumero(tx, "TYPE_QUI_N_EXISTE_PAS")),
    ).rejects.toThrow(/inconnu/i);
  });

  it("declare un prefixe unique par type de piece", () => {
    const prefixes = Object.values(TYPES_PIECES).map((t) => `${t.prefixe}|${t.annualise}`);
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });
});
