# 06 — Non-régression, build, accessibilité, performance

## 1. Validation transversale (commandes rejouées)

| Contrôle | Commande | Résultat |
|---|---|---|
| Typage | `npx tsc --noEmit` | **0 erreur** |
| Tests unitaires + intégration + actions | `npx vitest run` | **219 tests verts** (26 fichiers) |
| Tests E2E navigateur + accessibilité | `npx playwright test` | **34 tests verts** |
| Build de production | `npm run build` | **réussi** (`ƒ Middleware 34,4 kB`) |
| Audit dépendances | `npm audit` / `--omit=dev` | voir `07` (outillage build/CLI, non runtime) |

> **Régression détectée et corrigée pendant la remédiation** : un `import()`
> dynamique de `@/lib/audit` dans `autorisation.ts` (ajouté pour le traçage CA-05)
> cassait l'export statique de `/connexion` (`TypeError … webpack-runtime`). Résolu
> en important `tracer` **statiquement** (aucun cycle : `audit` n'importe pas
> `autorisation`). Build revérifié vert. C'est précisément le rôle du build dans
> la boucle de validation.

## 2. Accessibilité (CA-07)

- Jeton `--accent` porté à `#0a7ba3` (**4,8:1** sur blanc, WCAG 1.4.3 AA) ; chip
  `tiers` passé à `--accent-contraste` ; lien d'aide `projets` souligné en
  permanence (WCAG 1.4.1).
- Audit **axe-core WCAG 2.1 AA sur 22 pages** (listes, formulaires, administration,
  rapports) + test de **navigation clavier** + test de **restitution d'erreur de
  formulaire** : **0 violation serious/critical**.
- `tests/e2e/accessibilite.spec.ts`.

## 3. Non-régression fonctionnelle

- **Workflows** : les 5 chaînes (`tests/integration/chaine-*.test.ts`) restent
  vertes ; parcours de connexion + navigation inter-modules (E2E) verts.
- **Permissions / modules** : 219 tests, dont RBAC, confidentialité, séparation
  des tâches — aucun parcours légitime retiré. Les corrections CA-05/CA-13
  **resserrent** l'accès sans supprimer de fonctionnalité (un utilisateur habilité
  conserve ses accès ; cf. tests « non-régression » dans
  `documents-confidentialite.test.ts`).
- **Finances** : HT/TVA/TTC, numérotation sans trou, idempotence du règlement —
  inchangés et couverts.

## 4. Performance (CA-10)

Banc `scripts/benchmark.ts` corrigé (le filtre `projetId` résout désormais l'**id
réel** du projet `PRJ-B-10` via `findUniqueOrThrow` ; auparavant 0 ligne). Mesure
sur **5 000 pièces**, poste de développement (SQLite local) :

| Requête | p50 | p95 |
|---|---:|---:|
| Liste factures (page 50, tri date) | 4,0 ms | 4,1 ms |
| Rentabilité d'un projet (aggregate sum, projet peuplé) | 0,1 ms | 0,2 ms |
| Tableau de bord (groupBy statut) | 1,0 ms | 1,1 ms |
| Encours total (aggregate global) | 0,4 ms | 0,5 ms |

> **Honnêteté de mesure** : ces chiffres sont **locaux** et **ne garantissent pas**
> les performances en production. La mesure HTTP de bout en bout demandée par le
> plan n'est **pas** incluse (elle exige un serveur lancé et resterait locale) :
> c'est une limite assumée, non une performance revendiquée.
