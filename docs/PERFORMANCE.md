# PERFORMANCE — mesures sous volume

Objectivation du domaine 8 (performance). Banc reproductible, base SQLite
**isolée**, requêtes Prisma représentatives de l'application.

## Méthode

```bash
BENCH="/tmp/flowrun-bench/bench.db"
DATABASE_URL="file:$BENCH" npx prisma db push --skip-generate --accept-data-loss
DATABASE_URL="file:$BENCH" npx tsx scripts/benchmark.ts 200 25   # 200 projets × 25 pièces
```
Chaque requête est chronométrée sur 50 itérations après un tir de chauffe ;
on reporte p50 et p95. Le script n'importe aucun module `src/` (requêtes brutes
équivalentes aux écrans : liste factures, agrégat de rentabilité, tableau de bord).

## Résultat de référence (5 000 pièces)

| Requête | p50 | p95 |
|---|---:|---:|
| Liste factures (page 50, tri date) | 3,8 ms | 3,9 ms |
| Rentabilité d'un projet (aggregate sum) | 0,1 ms | 0,2 ms |
| Tableau de bord (groupBy statut) | 1,0 ms | 1,0 ms |
| Encours total (aggregate global) | 0,4 ms | 0,5 ms |

Insertion de 5 000 pièces : ~0,4 s.

> Mesures sur poste de développement (Apple Silicon, SQLite local). Les temps
> restent **très inférieurs à 10 ms** au p95 à ce volume, cohérent avec la cible
> d'un ERP mono-instance. Les 74 index du schéma couvrent les tris et filtres des
> listes. À réévaluer avant toute montée en charge significative (volumes ×10),
> en relançant le banc avec des paramètres plus élevés (`scripts/benchmark.ts`).
