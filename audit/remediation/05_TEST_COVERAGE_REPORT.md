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

## 4. Mesures de couverture — méthode et honnêteté

- **Couverture de code** : non mesurée automatiquement dans ce lot (pas de
  `--coverage` exécuté). **Non déclarée** faute de méthode de calcul ici.
- **Couverture d'exigences** (invariantes financières + RBAC + confidentialité) :
  les 8 exigences du §3 sont couvertes par un test exécutant la fonction réelle.
- **Couverture de workflow** : les 5 chaînes restent couvertes par
  `tests/integration/chaine-*.test.ts` (niveau intégration) ; l'E2E navigateur
  couvre connexion + navigation + accessibilité, pas chaque écran CRUD→export.
- **Totaux exécutés** : `npx vitest run` → **219 tests** (26 fichiers) ;
  `npx playwright test` → voir `06`.

## 5. Limites assumées (CA-06 non entièrement clos)

Les 3 tests non probants signalés par le contre-audit
(`autorisation.test.ts` câblage par recherche de chaîne, `it.each` dupliqué,
`couverture-modules.test.ts` « cycle de maintenance » en `prisma.update`) n'ont
**pas** été retirés : ils restent présents mais ne constituent plus l'unique
preuve, désormais fournie par les tests de Server Actions réelles. Leur nettoyage
est une amélioration de qualité restante (statut CA-06 : EN COURS).
