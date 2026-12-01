# 06 — Validation des parcours métier (intermodules)

> Statut d'exécution (audit initial) : **🟡 tracé par le code** (logique, statuts, numérotation, gardes et traces vérifiés par inspection) — **non rejoué end-to-end** faute de suite E2E (AUD-005).
>
> **Mise à jour post-Vague 2 : ✅ chaînes rejouées en INTÉGRATION et au NAVIGATEUR.** Les 5 chaînes sont couvertes par des **tests d'intégration exécutables** sur base SQLite isolée (`tests/integration/`, statuts/filiation/numéros/totaux de bout en bout) ; les parcours clés sont aussi validés en **E2E navigateur** (`tests/e2e/`, Playwright + Chromium : connexion, navigation inter-modules, et parcours **négatifs** — page protégée redirigée, API refusée sans session). Preuves : `npx vitest run` → **174 verts** ; `npx playwright test` → **7 verts** (voir `07`).

## Chaîne 1 — Proforma → commande → projet → exécution → PV → facture → paiement

| Étape | Mécanisme | Constat |
|---|---|---|
| Devis/Proforma | `creer` + numérotation + statuts | ✅ codé/gardé |
| Transformation en commande | `transformerEnCommande` (commercial/actions.ts:317) reprend `creeParId`, numérote | 🟡 |
| Lien projet | ProjetSite, activités, OT | 🟡 |
| PV de réception | multisites, réserves, répercussion statut site (`operations-actions.ts:signerPv`) | 🟡 |
| Facture | émission, échéance | 🟡 |
| Encaissement | plafonné au reste dû (`finances/actions.ts:164`) | ✅ vérifié (plafond) |

**Risque de rupture :** ~~pas de contrôle « émetteur ≠ validateur » sur l'émission facture~~ → **résolu Vague 1** (AUD-001). **Cohérence statut/numéro : ✅ prouvée** par `tests/integration/chaine-commerciale.test.ts` (devis BROUILLON→ENVOYE→ACCEPTE→TRANSFORME, commande CONFIRMEE→FACTUREE, facture EMISE→PARTIELLE→PAYEE ; totaux figés cohérents ; encaissement partiel puis solde ; avoir soldant la facture).

## Chaîne 2 — Demande d'achat → validation → commande fournisseur → réception → facture → règlement

| Étape | Mécanisme | Constat |
|---|---|---|
| Demande d'achat | `creer` + `creeParId` | ✅ |
| Approbation | **approbateur ≠ demandeur** imposé (`achats/actions.ts:131`) | ✅ vérifié |
| Commande fournisseur | depuis demande approuvée | 🟡 |
| Réception | statut, liaison | 🟡 |
| Facture fournisseur | `paiement-achat.ts` | 🟡 |
| Règlement | décaissement, mouvement | 🟡 |

**Point fort :** séparation des tâches réellement appliquée ici. **✅ chaîne prouvée** par `tests/integration/chaine-achats.test.ts` (refus « demandeur = approbateur » puis approbation par un tiers ; filiation demande→commande→facture ; réception ; règlement recalculé → PAYEE).

## Chaîne 3 — RH → affectation → feuille de temps → coût projet

| Étape | Mécanisme | Constat |
|---|---|---|
| Collaborateur | dossier, salaire | ✅ |
| Feuille de temps | saisie gardée (`feuille_temps.creer`) | 🟡 |
| Imputation coût projet | `rentabilite.ts` | ✅ **tranché** : la valorisation temps→coût est **hors périmètre, par choix d'entreprise** |

**Réserve levée (Vague 2) :** le modèle porte un **salaire mensuel**, pas de **coût horaire/journalier** (`Collaborateur.salaire` ; `FeuilleTemps.duree` en jours). Le coût réel du projet (`rentabilite.ts`) agrège **dépenses + factures fournisseurs HT** ; il **n'intègre pas** la masse salariale. Ce choix est désormais **documenté dans `rentabilite.ts`** et **prouvé par `tests/integration/chaine-projet.test.ts`** : ajouter 12 jours de feuilles de temps **ne modifie pas** `coutsReels`. Le temps reste tracé et imputé au projet (traçabilité RH), mais n'est pas valorisé en coût. *Câblage temps→coût = évolution produit à décider, hors audit.*

## Chaîne 4 — Stock → sortie → consommation projet → coût

| Étape | Mécanisme | Constat |
|---|---|---|
| Mouvement de sortie | gardé, valorisation (`niveaux-stock.ts`) | ✅ niveau net entrée−sortie prouvé (`chaine-operations.test.ts`) |
| Consommation projet | liaison projet | ✅ mouvement imputé au projet |
| Coût | agrégation | 🟡 coût matière via dépenses/factures fournisseurs (`rentabilite.ts`) ; valorisation stock→coût par mouvement = évolution produit |

## Chaîne 5 — Incident QHSE → action corrective → vérification → clôture

| Étape | Mécanisme | Constat |
|---|---|---|
| Incident | création, gravité | ✅ (`chaine-operations.test.ts`) |
| Action corrective | liaison incident | ✅ liaison + cascade à la suppression (pas d'orphelin) |
| Vérification → clôture | statuts | ✅ action A_FAIRE→EN_COURS→FAITE→VERIFIEE, incident DECLARE→EN_ANALYSE→CLOTURE |

## Divergences registres / documents / dashboards
- **Alignement rentabilité** : les rapports réutilisent les règles de `rentabilite.ts` (factures HT − avoirs vs dépenses approuvées/payées + factures fournisseurs) — cohérence voulue entre fiche projet et rapport. ✅ par conception.
- **Tableau de bord** : carnet/marge sur budgets prévisionnels, montants réels issus de la facturation/dépenses — distinction explicite. ✅
- **À prouver par E2E** : qu'aucun statut incohérent ni double saisie ne survient sur une exécution réelle d'une chaîne complète.

## Conclusion
La logique des 5 chaînes est **présente, gardée et cohérente par conception**. Les deux réserves de l'audit initial sont **levées** : séparation commerciale (AUD-001, Vague 1) et valorisation temps→coût (tranchée hors périmètre, documentée et prouvée, Vague 2). **Les 5 chaînes sont rejouées de bout en bout par des tests d'intégration exécutables** (base isolée) couvrant statuts, filiation, numéros et totaux, **et les parcours clés sont validés en E2E navigateur** (Playwright) avec leurs variantes négatives (accès refusé) — **AUD-005 est levé** (intégration + concurrence + E2E navigateur + CI). Reste, pour le Grade S, l'extension de l'E2E à une couverture CRUD→export exhaustive par module.
