import "server-only";
import { prisma } from "@/lib/prisma";

export type SoldeCompte = {
  id: string;
  code: string;
  libelle: string;
  type: string;
  soldeInitial: number;
  entrees: number;
  sorties: number;
  solde: number;
};

/** Soldes de tous les comptes actifs, calculés depuis les mouvements non annulés. */
export async function soldesComptes(): Promise<SoldeCompte[]> {
  const comptes = await prisma.compte.findMany({
    where: { archiveLe: null },
    orderBy: [{ type: "asc" }, { libelle: "asc" }],
  });

  const flux = await prisma.mouvement.groupBy({
    by: ["compteId", "sens"],
    where: { annuleLe: null },
    _sum: { montant: true },
  });

  const parCompte = new Map<string, { ENTREE: number; SORTIE: number }>();
  for (const f of flux) {
    const e = parCompte.get(f.compteId) ?? { ENTREE: 0, SORTIE: 0 };
    e[f.sens as "ENTREE" | "SORTIE"] = f._sum.montant ?? 0;
    parCompte.set(f.compteId, e);
  }

  return comptes.map((c) => {
    const f = parCompte.get(c.id) ?? { ENTREE: 0, SORTIE: 0 };
    return {
      id: c.id,
      code: c.code,
      libelle: c.libelle,
      type: c.type,
      soldeInitial: c.soldeInitial,
      entrees: f.ENTREE,
      sorties: f.SORTIE,
      solde: c.soldeInitial + f.ENTREE - f.SORTIE,
    };
  });
}

/** Trésorerie totale disponible (somme des soldes). */
export async function tresorerieTotale(): Promise<number> {
  const comptes = await soldesComptes();
  return comptes.reduce((s, c) => s + c.solde, 0);
}
