# 07 — Preuves d'exécution

Toutes les commandes ci-dessous sont **non destructives** et reproductibles depuis la racine du projet. Résultats constatés lors de l'audit.

> **Mise à jour post-Vague 1.** Après remédiation : **`npx vitest run` → 156 tests verts** (9 fichiers ; 139 → +17 tests d'acceptation AUD-001/002/003/004). **`npx tsc --noEmit` → 0 erreur** (après migration `zod` v4). **`npm audit` → 12 vulnérabilités, 0 *high/critical* runtime** (`zod` 4.6.7 ; les 12 restantes sont toutes de l'outillage dev/build : vitest, vite, tinypool, prisma CLI, postcss…). Les sections ci-dessous conservent les chiffres de l'audit initial pour mémoire.
>
> **Mise à jour post-Vague 2 (fiabilisation — complète).** **`npx vitest run` → 174 tests verts** (15 fichiers ; 156 → +18 tests d'**intégration**) · **`npx playwright test` → 7 tests E2E verts** (navigateur Chromium) · **`npx tsc --noEmit` → 0 erreur.** Nouveautés :
> - **Base SQLite de test ISOLÉE** (`tests/integration/`, global-setup Vitest : `prisma db push` sur un fichier jetable, détruit en fin de suite ; `DATABASE_URL` jamais celui du développement). Durcissement SQLite **WAL + `busy_timeout`** appliqué via `src/lib/prisma.ts` (`configurerSqlite`).
> - **Intégration des 5 chaînes métier de `06`** : commerciale (devis→commande→facture→encaissement→avoir), achats (demande→approbation→commande→réception→facture→règlement), projet/rentabilité, QHSE (incident→action→clôture), stock (entrée/sortie→niveau). Statuts, filiation, numéros et totaux vérifiés de bout en bout.
> - **Concurrence/idempotence (AUD-007)** : 40 numérotations parallèles sans doublon ni trou ; 25 créations parallèles sans collision `@unique` ; plafond anti trop-perçu et recalcul de règlement idempotent.
> - **Test négatif API** (`tests/integration/api-documents.test.ts`) : l'appel direct à `GET /api/documents/[id]` renvoie **401** sans session, **403** sans `document.lire`, **403** sur une pièce RH sans droit RH (AUD-004) et **403** sur un document C3 sans administration ; une session habilitée franchit toutes les gardes (410 = fichier absent).
> - **E2E navigateur** (`tests/e2e/`, **Playwright 1.65 + Chromium**) : serveur Next de test sur base SQLite **dédiée et seedée** (`preparer.ts`, port 3101). 7 tests verts — connexion admin nominale, navigation `/commercial/factures` et `/finances/tresorerie`, et **parcours négatifs** : page protégée → redirection `/connexion`, `GET /api/documents/[id]` → **401** sans session, admin habilité → **404** (pas 401/403).
> - **CI** : `.github/workflows/ci.yml` (typage → vitest → `npm audit` runtime → E2E Playwright), prêt à s'activer dès l'hébergement GitHub.
>
> **Reste pour le Grade S (Vague 3) :** couverture CRUD→export **exhaustive par module**, **mesures de performance**, **documentation de gouvernance**.
>
> **Mise à jour post-Vague 4 (certification — re-contrôle complet).** `npx tsc --noEmit` → **0 erreur** · `npx vitest run` → **191 tests verts** (18 fichiers ; +couverture par module, +atomicité/orphelins) · `npx playwright test` → **10 tests E2E verts** (dont **accessibilité** axe WCAG 2.1 AA, 0 violation serious/critical après remédiation de contraste — AUD-012) · `npm run build` → **réussi** (`ƒ Middleware 34,4 kB` : CSP par nonce compilée en production) · `npm audit` → **aucune vulnérabilité runtime exploitable** (restes = outillage build/CLI : prisma CLI, postcss). Banc perf : p95 **< 10 ms** à 5 000 pièces. **Score recalculé : 95,3 → Grade S** (sous réserve du contreseing). Journal complet : `10_CERTIFICATION_GRADE_S.md`.

## 1. Tests unitaires
```
npx vitest run
```
**Résultat :** `Test Files 9 passed (9)` · `Tests 139 passed (139)`.
Fichiers : `achats`, `autorisation`, `export`, `numerotation`, `operations`, `phase4`, `securite`, `validation`, `ventes` (+ `vide.ts`). **Tous unitaires** (logique pure). Aucun test d'intégration/E2E/concurrence → **AUD-005**.

## 2. Typage
```
npx tsc --noEmit
```
**Résultat :** **0 erreur** côté source (seuls des artefacts transitoires `.next/types/*` peuvent apparaître si `next dev` tourne en parallèle ; disparaissent après `rm -rf .next`).

## 3. Build de production (sans déploiement)
```
rm -rf .next && npm run build
```
**Résultat :** build **réussi** (`prisma generate && next build`), routes statiques et dynamiques générées. Aucune migration ni déploiement.

## 4. Audit des dépendances
```
npm audit            # synthèse
npm audit --json     # détail par paquet
```
**Résultat :** **15 vulnérabilités — 2 critiques, 8 hautes, 5 modérées.**

| Sévérité | Paquet | Nature | Portée |
|---|---|---|---|
| CRITICAL | tinypool / vitest | Prototype pollution → RCE (worker options) | **dev** (tests) |
| CRITICAL | vitest / @vitest/mocker | Path traversal / arbitrary file read | **dev** |
| HIGH | **zod** | Épuisement mémoire (collections contraintes surdimensionnées) | **runtime** |
| HIGH | sharp | Vulnérabilités libvips héritées | build/image (indirect) |
| HIGH | vite / esbuild | Path traversal dev server | **dev** |
| HIGH | postcss | XSS via `</style>` non échappé | build |
| HIGH | prisma / @prisma/config | deepmerge-ts | **dev/CLI** |
| HIGH | effect / deepmerge-ts | Stack exhaustion / contexte | **dev (indirect)** |
| MODERATE | next, tsx, vite-node, esbuild | diverses | build/dev |

→ **AUD-003.** Runtime réellement exposé : `zod`.

## 5. Inventaire structurel (commandes)
```
find src -name '*.ts' -o -name '*.tsx' | wc -l        # 227 fichiers
find src -name '*.ts' -o -name '*.tsx' | xargs wc -l   # 30 822 lignes
grep -c '^model ' prisma/schema.prisma                 # 43 modèles
grep -c '@@index' prisma/schema.prisma                 # 74 index
grep -cE '@unique|@@unique' prisma/schema.prisma       # 31 contraintes d'unicité
grep -oE 'onDelete: [A-Za-z]+' prisma/schema.prisma | sort | uniq -c   # 25 Cascade / 29 SetNull / 4 Restrict
grep -rn '\.\$transaction(' src --include='*.ts' | wc -l               # 44 transactions (15 fichiers)
grep -rho 'exigerPermissionAction' src/app --include='*.ts' | wc -l    # 98 gardes
find src/app -name route.ts                            # 4 routes API
```

## 6. Contrôles de sécurité ciblés (commandes)
```
grep -rln 'dangerouslySetInnerHTML' src     # 1 (layout.tsx, script thème statique)
grep -rln 'queryRaw\|executeRaw' src        # 1 (sauvegarde.ts, VACUUM INTO échappé)
grep -rlnE '\beval\(|new Function\(' src     # 0
ls src/middleware.ts                        # absent (auth par page/action)
```

## 7. Contrôle « séparation des tâches » (commande déterminante)
```
grep -rln 'controleSeparationDesTaches' src/app     # 1 fichier seulement (maintenance-actions.ts)
grep -n 'creeParId === session.id' src/app/(app)/achats/actions.ts   # séparation inline (ligne 131)
```
→ **AUD-001** : helper central sous-utilisé ; Achats réimplémente ; commercial non couvert.

## 8. Intégrité financière (références de code vérifiées)
- `src/lib/ventes.ts:120-172` — `calculerLigne` / `calculerPiece` : entiers F CFA, `Math.round` à chaque étape, remise sur brut HT, TVA sur net, totaux sommés sans dérive, TVA par taux.
- `src/app/(app)/finances/actions.ts:164-168` — plafond anti trop-perçu.
- `src/lib/reglement.ts:50-61` — montant réglé = encaissements + avoirs imputés.
- `src/lib/numerotation.ts:86-108` — numérotation transactionnelle.

## 9. Vérifications navigateur (base de démonstration, lecture)
- Tableau de bord, écran Rôles & permissions, fiche facture/devis imprimable, formulaires — rendus corrects (contrôlés lors de la passe UX). Aucune donnée réelle touchée ; soumissions limitées à des cas d'échec de validation (aucune création).

## Limites de preuve
- Pas de preuve **E2E** (aucune suite disponible) → conformité fonctionnelle et workflows restent **🟡**.
- Performance **non mesurée** sous volume.
- Conformité **fiscale SYSCOHADA** non prouvée (validation expert-comptable requise).
