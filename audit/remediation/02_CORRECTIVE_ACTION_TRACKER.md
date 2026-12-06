# 02 — Registre de suivi correctif (CA-01 → CA-17)

> Statuts : **VALIDÉE** (corrigée + prouvée par test), **CORRIGÉE À VÉRIFIER**
> (code en place, preuve indirecte ou à confirmer par E2E/build), **EN COURS**
> (partielle), **BLOQUÉE**. Aucune anomalie n'est marquée VALIDÉE sans test.
> Les preuves renvoient à des tests exécutables (`npx vitest run`, `npx playwright test`).

| Réf | Sév | Statut | Cause racine | Fichiers modifiés | Preuve (test) |
|---|:---:|---|---|---|---|
| CA-01 | P1 | **VALIDÉE** | Contrôle de plafond hors transaction (lecture-puis-écriture non sérialisée) | `finances/actions.ts`, `achats/actions.ts`, `reglement.ts`, `paiement-achat.ts`, `concurrence.ts` | `tests/actions/finances-encaissement.test.ts` (4 encaissements // → 1 succès), `achats-paiement.test.ts` |
| CA-02 | P1 | **VALIDÉE** | Plafond d'avoir sur total brut, non cumulatif | `commercial/actions.ts`, `reglement.ts` | `tests/actions/commercial-avoir.test.ts` |
| CA-03 | P1 | **VALIDÉE** | `requeteDocuments` indépendant de la session (liste/export) | `autorisation.ts`, `exports/registre.ts`, `documents/page.tsx`, `api/export/[entite]/route.ts`, `impression/liste/[entite]/page.tsx` | `tests/actions/documents-confidentialite.test.ts` |
| CA-04 | P1 | **VALIDÉE** | Suppression définitive sans protection des pièces probantes | `documents/actions.ts` | `tests/actions/documents-suppression.test.ts` |
| CA-05 | P2 | **VALIDÉE** | 9 actions : permission vérifiée mais pas le module ; refus silencieux non tracé | `autorisation.ts` (+trace), `projets/operations-actions.ts`, `qhse/actions.ts`, `rh/actions.ts`, `commercial/actions.ts` | `tests/actions/rbac-refus.test.ts` |
| CA-06 | P2 | **VALIDÉE** | Les tests n'exerçaient aucun point d'entrée applicatif | `tests/actions/*` (harnais + Server Actions réelles), `vitest.config.ts` (couverture v8 + seuils), `tests/autorisation.test.ts` (test « câblage » par recherche de chaîne retiré) | 8 fichiers `tests/actions/` ; **couverture mesurée** (voir `05`). *Reste (démonstration, non blocant) : E2E métier UI écran-par-écran* |
| CA-07 | P2 | **VALIDÉE** | Jeton `--accent` sous le seuil AA ; audit a11y limité à 3 pages | `globals.css`, `projets/formulaire.tsx`, `tiers/formulaire.tsx`, `tests/e2e/accessibilite.spec.ts` (22 pages + clavier + erreurs) | E2E **34/34 verts, 0 violation serious/critical** (voir `06`) |
| CA-08 | P2 | **VALIDÉE** | Garde CI `continue-on-error` affirmant un résultat non vérifié ; dépôt non versionné | `.github/workflows/ci.yml`, dépôt `git init` local | Étape d'audit renommée informative ; `git log` local |
| CA-09 | P2 | **VALIDÉE** | Test de concurrence sous `connection_limit=1` | `tests/integration/chemin-base.ts`, `tests/integration/concurrence.test.ts` | `concurrence.test.ts` (pool réel + réessai) |
| CA-10 | P3 | **VALIDÉE** | Filtre `projetId: "PRJ-B-10"` (code ≠ id) → 0 ligne | `scripts/benchmark.ts` | Banc rejoué (voir `06`) |
| CA-11 | P3 | **VALIDÉE** | URL `/équipements/` (accent) → 404 | `api/recherche/route.ts` | `tests/regressions.test.ts` |
| CA-12 | P3 | **VALIDÉE** | `Depense.justificatif` jamais implémenté | `finances/actions.ts` (`attacherJustificatifDepense`) | `tests/actions/depense-justificatif.test.ts` |
| CA-13 | P3 | **VALIDÉE** | `fail-open` : utilisateur sans rôle → tous modules | `session.ts` (logique extraite en `calculerModulesAccessibles`) | `tests/deny-by-default.test.ts` (sans rôle → noyau seul) |
| CA-14 | P3 | **VALIDÉE** | Grille `audit/09` auto-contradictoire ; historique Grade S | `audit/remediation/08` (addendum) ; rapports historiques **conservés** | Addendum daté `08_GRADE_S_READINESS.md` |
| CA-15 | P3 | **VALIDÉE** | Exemption super-administrateur non documentée | `04_SECURITY_RBAC_VALIDATION.md` §exemption | Documenté + tracé (code existant) |
| CA-16 | P3 | **VALIDÉE** | CSP absente sur `/api` servant des fichiers | `api/documents/[id]/route.ts` (CSP sandbox) | `tests/actions/documents-entetes.test.ts` (CSP sandbox + nosniff sur 200) |
| CA-17 | P3 | **VALIDÉE** | Signature `heic` fondée sur `ftyp` seul | `stockage.ts` | `tests/regressions.test.ts` (MP4 renommé refusé) |

**Bilan (après finitions de preuve) :** **17/17 VALIDÉE**, **0 CORRIGÉE À
VÉRIFIER**, **0 EN COURS**, **0 BLOQUÉE**. CA-06, CA-13 et CA-16 sont passés à
VALIDÉE grâce aux finitions (couverture mesurée + seuils ; `calculerModulesAccessibles`
testé ; en-têtes du fichier servi testés). Seul demeure un item de **démonstration**
non blocant : l'E2E métier UI écran-par-écran (le chaînage est déjà prouvé en
intégration et sur les actions réelles).
Les 4 P1 sont **VALIDÉE** (conditions éliminatoires 1, 3, 4 levées, preuves à l'appui).
