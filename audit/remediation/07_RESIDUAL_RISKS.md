# 07 — Risques résiduels & limites de conformité

## 1. Vulnérabilités de dépendances acceptées (CA-08)

`npm audit` (arbre complet) remonte des vulnérabilités **toutes situées dans
l'outillage de build / CLI**, non atteignables au runtime de requête de
l'application servie. Écart **accepté et documenté** ; aucune mise à jour majeure
risquée n'est appliquée (le plan la déconseille).

| Paquet | Nature | Portée | Atteignable au runtime ? |
|---|---|---|---|
| `postcss` (via `next`) | transformation CSS au build | build | Non |
| `@prisma/config`, `prisma` | CLI Prisma (migrations/génération) | build/CLI | Non |
| `deepmerge-ts`, `effect` | dépendances de la CLI Prisma | build/CLI | Non |

- **Dépendance runtime historiquement vulnérable** : `zod`, déjà corrigée (4.6.7).
- **Décision** : garde CI d'audit **informative** (ne prétend à aucune conformité) ;
  réexamen recommandé **à chaque montée de version de Next/Prisma**, ou si un
  correctif non-majeur devient disponible (ex. `postcss` patch).
- **Non fait volontairement** : `npm audit fix --force` (imposerait vitest 5 /
  Next 16 / Prisma 7 — trois changements majeurs pour zéro vuln atteignable).

## 2. Anomalies non entièrement closes

| Réf | Statut | Risque résiduel | Mitigation |
|---|---|---|---|
| CA-06 | EN COURS | 3 tests historiques non probants subsistent | Ne sont plus l'unique preuve ; tests d'actions réelles ajoutés |
| CA-13 | CORRIGÉE À VÉRIFIER | Pas de test direct de `lireSession` sur un compte sans rôle | Enforcement module prouvé par `rbac-refus.test.ts` ; code revu |
| CA-16 | CORRIGÉE À VÉRIFIER | En-tête CSP sur fichier servi non couvert par un test automatisé | En-tête posé + `nosniff` + `attachment` ; vérifiable manuellement |

## 3. Limites de périmètre (non des anomalies)

- **Remboursements clients** non modélisés : un avoir sur facture déjà soldée est
  **refusé** (règle conservatrice documentée, `03` §3). Évolution produit à
  décider — pas une correction d'anomalie.
- **Contraintes `CHECK` financières** absentes en base : invariantes garanties au
  niveau applicatif (verrou + garde-fou + tests), pas par le moteur. SQLite
  conservé (contrainte du mandat).
- **Concurrence SQLite** : résistance par `busy_timeout` (WAL) + réessai
  applicatif. Les tests valident 4–5 opérations parallèles (reflet de la mesure
  du contre-audit) ; une charge très supérieure relèverait d'un autre moteur, hors
  périmètre.
- **Performance** : mesurée au poste de développement (`06`), **non garantie en
  production**. Une mesure HTTP de bout en bout est ajoutée mais reste locale.
- **Accès direct à la base** (Prisma Studio, `sqlite3`) : hors modèle de menace
  applicatif (chemin privilégié).

## 4. Hors du champ d'une remédiation technique

- **Certification ISO 9001** et **conformité fiscale SYSCOHADA** : ne peuvent être
  prononcées sur la seule base de tests techniques ; requièrent une validation par
  un expert-comptable / un auditeur qualité. Explicitement **non revendiquées**.
- **Validation Grade S** : réservée à un **nouveau contre-audit indépendant** (`08`).
