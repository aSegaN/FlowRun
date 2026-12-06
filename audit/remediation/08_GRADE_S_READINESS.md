# 08 — Aptitude à un nouveau contre-audit Grade S (+ addendum CA-14)

> Rédigé par l'équipe de remédiation. **Ce document n'est pas un contre-audit** :
> l'auteur des corrections ne peut pas certifier ses propres corrections. La
> validation du Grade S reste réservée à un **nouveau contre-audit indépendant**.

## Addendum daté — historique du Grade S (CA-14)

*2026-12-01.* Pour mémoire et sans réécriture des rapports antérieurs (conservés
tels quels dans `audit/` et `audit/independent-review/`) :

1. **Grade S auto-déclaré (95,3)** à l'issue des 4 vagues internes — `audit/00`,
   `audit/10`. Il était explicitement prononcé *« sous réserve du contreseing d'un
   réviseur indépendant »*.
2. **Contre-audit indépendant (72,3, S rejeté)** — `audit/independent-review/` : a
   infirmé par simulation reproductible deux invariantes financières déclarées
   conformes (CA-01, CA-02), révélé une fuite documentaire (CA-03), un risque de
   destruction de preuve (CA-04) et un niveau de preuve de test insuffisant
   (CA-06). La condition éliminatoire n°3 n'était pas levée.
3. **Remédiation (ce dossier)** — corrections appliquées et prouvées par des tests
   de Server Actions réelles ; preuves nouvelles dans `02`–`07`.

**Correction de cohérence** : la grille `audit/09_GRADE_S_ACCEPTANCE.md` affirmait
« 0 condition éliminatoire » tout en laissant des cases non cochées — contradiction
relevée par le contre-audit (CA-14). Le présent addendum fait foi : **le Grade S
n'a jamais été valablement établi** avant un contre-audit indépendant favorable.
Les rapports historiques ne sont pas modifiés (traçabilité).

## État des conditions éliminatoires après remédiation

| # | Condition | Avant (contre-audit) | Après remédiation | Preuve |
|---|---|:---:|:---:|---|
| 1 | Pas de perte irréversible de traçabilité | ❌ (CA-04) | ✅ | `documents-suppression.test.ts` |
| 2 | Pas de vuln. critique/élevée exploitable | ✅ | ✅ | runtime assaini ; outillage documenté (`07`) |
| 3 | Pas de corruption financière | ❌ (CA-01/02) | ✅ | `finances-encaissement`, `achats-paiement`, `commercial-avoir` |
| 4 | RBAC non contournable | ❌ (CA-03/05/13) | ✅ | `rbac-refus`, `documents-confidentialite` |
| 6 | Tests probants | ❌ (CA-06) | ✅ | Server Actions réelles + **couverture mesurée** (seuils en CI) ; test « câblage » non probant retiré |
| 7 | Couverture d'audit suffisante | ❌ | 🟡 | couverture d'exigences établie ; **couverture de code mesurée** (`src/lib` 61,5 % lignes / 81,8 % branches ; cœur financier 88,8 %) ; reste l'E2E UI écran-par-écran |

## Estimation honnête de maturité

Le plan correctif indépendant projetait **≈ 89–91** après résolution des 17
constats, et précisait que **le Grade S (≥ 95) n'est pas atteint par ce seul
plan**. Cette remédiation ne prétend pas au contraire :

- **Acquis** : les 4 P1 sont corrigés et **prouvés** ; le RBAC est verrouillé et
  tracé ; la confidentialité documentaire est cloisonnée ; la base de test exerce
  enfin le code applicatif réel ; la concurrence est testée en configuration
  réelle ; l'accessibilité AA est vérifiée sur 22 pages.
- **Désormais acquis aussi** (finitions de preuve) : couverture de code **mesurée
  et gardée en CI** ; CA-06, CA-13, CA-16 passés à **VALIDÉE** (17/17).
- **Manque pour un Grade S crédible** (travaux de **démonstration**, non de
  correction) : **E2E métier écran par écran** sur chaque module, matrice
  exigences→tests exhaustive, élévation de la couverture de code au-delà du cœur
  financier, modélisation des **remboursements**, et validation **SYSCOHADA** par
  un expert-comptable.

## Actions recommandées avant de solliciter le contre-audit

1. ~~Clore CA-06 ; mesurer la couverture~~ — **fait** (couverture v8 + seuils CI).
2. ~~Tests directs CA-13 / CA-16~~ — **fait** (`deny-by-default.test.ts`,
   `documents-entetes.test.ts`).
3. **Restant** : E2E métier UI (devis→commande→facture→encaissement→avoir),
   écran par écran sur chaque module.
4. **Restant** : élever la couverture hors cœur financier ; modéliser les
   remboursements ; validation SYSCOHADA par un expert-comptable.

## Conclusion

Le produit est **objectivement plus sûr et plus fiable** qu'au moment du
contre-audit, avec des **preuves exécutables** pour chaque P1. Il est **prêt pour
un nouveau contre-audit indépendant**, dont l'issue — et le niveau de note —
restent **à établir par ce tiers**, pas ici.
