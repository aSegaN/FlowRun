/**
 * Banc de performance (domaine 8). Mesure des requêtes représentatives sous
 * volume, sur une base SQLite ISOLÉE (jamais le développement). Usage :
 *
 *   DATABASE_URL="file:/tmp/bench.db" npx prisma db push --skip-generate --accept-data-loss
 *   DATABASE_URL="file:/tmp/bench.db" npx tsx scripts/benchmark.ts [nbProjets] [piecesParProjet]
 *
 * N'importe aucun module `src/` (server-only) : requêtes Prisma brutes,
 * équivalentes à celles de l'app (listes, agrégats de rentabilité, tableau de bord).
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const NB_PROJETS = Number(process.argv[2] ?? 200);
const PIECES_PAR_PROJET = Number(process.argv[3] ?? 25);

function percentile(valeurs: number[], p: number): number {
  const triees = [...valeurs].sort((a, b) => a - b);
  const i = Math.min(triees.length - 1, Math.floor((p / 100) * triees.length));
  return triees[i]!;
}

async function mesurer(nom: string, iterations: number, fn: () => Promise<unknown>) {
  await fn(); // warm-up
  const durees: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const t = performance.now();
    await fn();
    durees.push(performance.now() - t);
  }
  const p50 = percentile(durees, 50);
  const p95 = percentile(durees, 95);
  console.log(`  ${nom.padEnd(42)} p50=${p50.toFixed(1)}ms  p95=${p95.toFixed(1)}ms  (${iterations}×)`);
}

async function principal() {
  console.log(`\nBanc FlowRun — ${NB_PROJETS} projets × ${PIECES_PAR_PROJET} pièces\n`);

  // --- Jeu de données ---
  const t0 = performance.now();
  const client = await prisma.tiers.create({ data: { code: `CLI-BENCH`, natures: "CLIENT", raisonSociale: "Bench" } });
  const anneeBase = 2000;
  let seq = 0;
  for (let p = 0; p < NB_PROJETS; p++) {
    const projet = await prisma.projet.create({ data: { code: `PRJ-B-${p}`, nom: `Projet ${p}`, statut: "EN_COURS" } });
    const pieces = Array.from({ length: PIECES_PAR_PROJET }, (_v, i) => {
      const ht = 100_000 + i * 1000;
      return {
        numero: `FAC-${anneeBase}-${String(seq++).padStart(6, "0")}`,
        type: "FACTURE", statut: i % 3 === 0 ? "PAYEE" : "EMISE",
        clientId: client.id, projetId: projet.id,
        totalHT: ht, totalTva: 0, totalTTC: ht, totalBrutHT: ht, creeParId: "bench",
      };
    });
    await prisma.pieceVente.createMany({ data: pieces });
  }
  const total = NB_PROJETS * PIECES_PAR_PROJET;
  console.log(`Insertion de ${total} pièces en ${((performance.now() - t0) / 1000).toFixed(1)}s\n`);

  // --- Mesures ---
  // CA-10 : résoudre l'ID RÉEL du projet (le filtre sur son `code` renvoyait 0 ligne).
  const projetMesure = await prisma.projet.findUniqueOrThrow({ where: { code: "PRJ-B-10" }, select: { id: true } });

  await mesurer("Liste factures (page 50, tri date)", 50, () =>
    prisma.pieceVente.findMany({ where: { type: "FACTURE" }, orderBy: { date: "desc" }, take: 50 }),
  );
  await mesurer("Rentabilité d'un projet (aggregate sum)", 50, () =>
    prisma.pieceVente.aggregate({ where: { projetId: projetMesure.id, type: "FACTURE", statut: { not: "ANNULEE" } }, _sum: { totalHT: true } }),
  );
  await mesurer("Tableau de bord (groupBy type/statut)", 50, () =>
    prisma.pieceVente.groupBy({ by: ["statut"], _sum: { totalTTC: true }, _count: true }),
  );
  await mesurer("Encours total (aggregate global)", 50, () =>
    prisma.pieceVente.aggregate({ where: { statut: "EMISE" }, _sum: { totalTTC: true } }),
  );

  console.log("");
}

principal()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
