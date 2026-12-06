# 05 — Couverture de test (CA-06)

## 1. Le problème traité

Le contre-audit (`05_TEST_COVERAGE_REVIEW.md`) a établi que les 191 tests
d'origine **n'exerçaient aucun point d'entrée applicatif** : ils réimplémentaient
la logique, vérifiaient des chaînes de caractères ou écrivaient directement via
Prisma. Ils n'avaient vu aucune des 4 anomalies P1.

## 2. Ce qui a été ajouté — tests de Server Actions RÉELLES

Harnais `tests/actions/_harnais.ts` : session pilotée (`lireSession` mocké),
neutralisation de `next/cache` et `next/navigation`, utilisateur réel pour les
traces d'audit, fabriques de données. Les tests appellent **les fonctions
importées depuis `@/app/(app)/.../actions`**, pas une copie.

| Suite | Action réelle exercée | Cas couverts |
|---|---|---|
| `finances-encaissement.test.ts` | `encaisserFacture` | nominal, plafond, RBAC permission, RBAC module, **4 en //** |
| `achats-paiement.test.ts` | `payerFournisseur` | nominal, plafond, **4 en //** |
| `commercial-avoir.test.ts` | `creerAvoir` | 1ᵉ ok / 2ᵉ refusé, facture soldée, partiel plafonné |
| `documents-confidentialite.test.ts` | export `documents` réel + filtre | C3, RH, admin, super admin, filtre Prisma |
| `documents-suppression.test.ts` | `supprimerDocument` | projet facturé, RH, non-admin, purge admin |
| `rbac-refus.test.ts` | `changerStatutRisque`, `encaisserFacture` | module refusé + journalisation |
| `depense-justificatif.test.ts` | `attacherJustificatifDepense` | PDF ok, magic bytes, RBAC |

Démarche **red → green** respectée pour les P1 : les tests de CA-01 et CA-02
échouent sur le code d'origine (contrôle hors transaction / plafond brut) et
passent après correction.

## 3. Matrice exigence → règle → fonction → test → preuve

| Exigence | Règle métier | Fonction réelle | Test | Résultat |
|---|---|---|---|---|
| On n'encaisse pas plus que le dû | `Σ ENTREE ≤ totalTTC` (atomique) | `encaisserFacture` / `resteImputableVerrouille` | `finances-encaissement` | ✅ |
| On ne paie pas plus que le dû | `Σ SORTIE ≤ totalTTC` | `payerFournisseur` / `resteAPayerVerrouille` | `achats-paiement` | ✅ |
| On n'avoir pas plus que le reste | `Σ avoirs+enc ≤ totalTTC` | `creerAvoir` | `commercial-avoir` | ✅ |
| Cloisonnement C3/RH en liste & export | filtre session | `filtreDocumentsAutorises`, export `documents` | `documents-confidentialite` | ✅ |
| Pièce probante non supprimable | rattachement validé → refus | `supprimerDocument` | `documents-suppression` | ✅ |
| Double verrou + refus tracé | module ∧ permission, `ACCES_REFUSE` | `exigerPermissionAction`, `changerStatutRisque` | `rbac-refus` | ✅ |
| Numéro unique sous concurrence | `upsert`+`increment` atomique | `attribuerNumero` | `concurrence` | ✅ |
| Justificatif de dépense | Document rattaché | `attacherJustificatifDepense` | `depense-justificatif` | ✅ |

## 4. Mesures de couverture — méthode et chiffres

**Méthode** : provider **v8** (`@vitest/coverage-v8`), périmètre `src/lib/**`
(logique métier), commande `npm run test:coverage` (`vitest run --coverage`).
Seuils plancher appliqués dans `vitest.config.ts` : lignes 55 %, branches 75 %.

- **Couverture de code `src/lib/**`** (constatée) :
  **Lignes 61,5 % · Branches 81,8 % · Instructions 61,5 %** (2780/4523 lignes).
  Le reste non couvert est surtout du code d'export/rapports non exercé par les
  tests ; la **logique porteuse d'invariantes** est, elle, fortement couverte :

  | Module critique | Lignes | Branches |
  |---|---:|---:|
  | `ventes.ts` | 100 % | 91 % |
  | `reglement.ts` | 91 % | 64 % |
  | `paiement-achat.ts` | 91 % | 56 % |
  | `autorisation.ts` | 83 % | 93 % |
  | `concurrence.ts` | 79 % | 36 % |
  | `numerotation.ts` | 77 % | 100 % |
  | **Ensemble (ces 6)** | **88,8 %** | **82 %** |

- **Couverture d'exigences** (invariantes financières + RBAC + confidentialité) :
  les 8 exigences du §3 sont couvertes par un test exécutant la fonction réelle.
- **Couverture de workflow** : 5 chaînes couvertes en **intégration**
  (`tests/integration/chaine-*.test.ts`) ; E2E navigateur = connexion, navigation,
  accessibilité (22 pages). **Non couvert** : E2E UI écran-par-écran (CRUD→export).
- **Totaux exécutés** : `npx vitest run` → **223 tests** (28 fichiers) ;
  `npx playwright test` → **34 tests** (voir `06`).

## 5. Nettoyage des tests non probants + limite restante

- Le test **« câblage » par recherche de chaîne** (`autorisation.test.ts`) a été
  **retiré** : il lisait le source sans l'exécuter. La séparation des tâches est
  désormais couverte par le test de la fonction réelle `controleSeparationDesTaches`
  (it.each) et par l'exécution des modules d'actions réels.
- Les deux autres (it.each sur le helper pur ; cycle de maintenance en intégration)
  sont **conservés** car ce sont des tests légitimes (fonction pure / intégration
  Prisma), non des pseudo-preuves par chaîne de caractères.
- **Limite restante, non blocante** : un **E2E métier UI écran-par-écran**
  (devis→commande→facture→encaissement par l'interface). Le chaînage est déjà
  prouvé au niveau intégration (`chaine-commerciale.test.ts`) et sur les actions
  réelles (`encaisserFacture`, `creerAvoir`). C'est un travail de **démonstration**
  (cf. `08`), pas une correction d'anomalie.
