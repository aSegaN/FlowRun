# 09 — Journal des modifications (remédiation post-contre-audit)

## Code applicatif

- **`src/lib/concurrence.ts`** (nouveau) — `ErreurMetier` + `executerAvecReessais`
  (réessai sur conflit de verrou SQLite).
- **`src/lib/reglement.ts`** — `resteImputableVerrouille` (verrou-écriture + reste
  imputable) ; garde-fou `totalRegle > totalTTC + 1` (CA-01/CA-02).
- **`src/lib/paiement-achat.ts`** — `resteAPayerVerrouille` ; garde-fou
  `totalPaye > totalTTC + 1` (CA-01).
- **`src/app/(app)/finances/actions.ts`** — `encaisserFacture` atomique ;
  `attacherJustificatifDepense` (nouveau, CA-12).
- **`src/app/(app)/achats/actions.ts`** — `payerFournisseur` atomique (CA-01).
- **`src/app/(app)/commercial/actions.ts`** — `creerAvoir` plafonné sur le reste
  imputable (CA-02) ; `annulerPiece` via `exigerPermissionAction` (CA-05).
- **`src/lib/autorisation.ts`** — `peutAdministrerGed`, `filtreDocumentsAutorises`
  (CA-03) ; traçage `ACCES_REFUSE` dans `exigerPermissionAction` (CA-05).
- **`src/lib/exports/registre.ts`** + **`api/export/[entite]/route.ts`** +
  **`impression/liste/[entite]/page.tsx`** — `charger(parametres, session)` ;
  descripteur `documents` filtré (CA-03).
- **`src/app/(app)/documents/page.tsx`** — filtre session sur liste + pagination (CA-03).
- **`src/app/(app)/documents/actions.ts`** — `supprimerDocument` protège les
  pièces probantes, purge réservée à l'admin GED (CA-04).
- **`src/app/(app)/projets/operations-actions.ts`**, **`qhse/actions.ts`**,
  **`rh/actions.ts`** — 8 actions passées à `exigerPermissionAction` (CA-05).
- **`src/lib/session.ts`** — fin du fail-open : sans rôle → modules noyau seuls (CA-13).
- **`src/app/api/documents/[id]/route.ts`** — CSP `sandbox` sur le fichier servi (CA-16).
- **`src/lib/stockage.ts`** — signature HEIC renforcée (marque de format, CA-17).
- **`src/app/api/recherche/route.ts`** — lien `/equipements/` sans accent (CA-11).
- **`src/app/globals.css`** — `--accent` porté à #0a7ba3 (contraste AA, CA-07).
- **`src/app/(app)/projets/formulaire.tsx`**, **`tiers/formulaire.tsx`** — lien
  souligné / texte accent-contraste (a11y, CA-07).

## Tests

- **`tests/actions/`** (nouveau) — harnais `_harnais.ts` + 6 suites de **Server
  Actions réelles** : encaissement, paiement fournisseur, avoir, confidentialité
  documentaire, suppression de document, RBAC/refus, justificatif de dépense (CA-06).
- **`tests/integration/concurrence.test.ts`** — réécrit sans `connection_limit=1`
  (CA-09).
- **`tests/integration/chemin-base.ts`** — `connection_limit=1` retiré (CA-09).
- **`tests/regressions.test.ts`** (nouveau) — lien équipement (CA-11), HEIC (CA-17).
- **`tests/e2e/accessibilite.spec.ts`** — élargi à 22 pages + clavier + erreurs (CA-07).

## Configuration & outillage

- **`scripts/benchmark.ts`** — filtre projet par id réel + mesure représentative (CA-10).
- **`.github/workflows/ci.yml`** — étape d'audit rendue **informative et honnête**
  (plus de `continue-on-error` masquant un échec présenté comme conformité) (CA-08).
- **Dépôt git local initialisé** (`git init`, 1 commit baseline, sans distant) (CA-08).

## Finitions de preuve (2ᵉ itération)

- **`src/lib/session.ts`** — logique des modules extraite en fonction pure
  `calculerModulesAccessibles` (testable) ; `autorisation.ts` importe `tracer`
  **statiquement** (corrige une régression de build de `/connexion`).
- **`vitest.config.ts`** — **couverture v8** sur `src/lib/**` + seuils bloquants
  (lignes 55 %, branches 75 %) ; script `npm run test:coverage`.
- **`.github/workflows/ci.yml`** — étape de tests passée à `test:coverage` (seuils
  de couverture bloquants en CI).
- **`tests/deny-by-default.test.ts`** (nouveau) — CA-13 (sans rôle → noyau seul).
- **`tests/actions/documents-entetes.test.ts`** (nouveau) — CA-16 (CSP sandbox +
  nosniff sur le fichier servi).
- **`tests/autorisation.test.ts`** — test « câblage » par recherche de chaîne
  **retiré** (non probant, CA-06).
- **Couverture mesurée** : `src/lib` 61,5 % lignes / 81,8 % branches ; cœur
  financier/RBAC 88,8 % lignes.
- **Statuts** : CA-06, CA-13, CA-16 → **VALIDÉE** (17/17).

## Documentation

- **`audit/remediation/`** (nouveau) — 9 livrables de remédiation.
- Rapports historiques `audit/` et `audit/independent-review/` **conservés sans
  modification** (CA-14) ; addendum daté dans `08_GRADE_S_READINESS.md`.
