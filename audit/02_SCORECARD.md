# 02 — Scorecard pondéré & Grade actuel

> Audit indépendant de **FlowNRG ERP** — environnement de développement local (SQLite conservé, aucun déploiement prévu).
> Toutes les notes sont adossées à des preuves consultables (voir `03_FINDINGS_REGISTER.md`, `05`, `07`).
> **Mise à jour post-Vague 4 (certification — RÉALISÉE).** Après V1→V3, la Vague 4 ajoute la **couverture par module** (export + cycles référentiels/RH/maintenance), les tests d'**atomicité et d'orphelins**, l'**audit d'accessibilité WCAG 2.1 AA** (avec remédiation de contraste) puis le **re-contrôle complet** (`02`–`07` rejoués, build de production validé). Score recalculé : **95,3**. Historiques : C 68,9 → B 71,9 → A 86,7 → A 90,9 → **S 95,3**. Détail et preuves : `10_CERTIFICATION_GRADE_S.md`.

## Résultat global

| Indicateur | Valeur (post-Vague 4) | Post-V3 | Post-V2 | Initial |
|---|---|---|---|---|
| **Score global** | **95,3 / 100** | 90,9 | 86,7 | 68,9 |
| **Grade** | **S** (≥ 95) — *atteint, sous réserve du contreseing du réviseur indépendant* | A | A | C |
| **Écart au seuil Grade S (95)** | **+0,3 (atteint)** | −4,1 | −8,3 | −26,1 |
| **Taux de couverture de l'audit** | **~95 %** (static + exécuté : intégration, E2E, a11y, perf, build) | ~93 % | ~90 % | ~72 % |
| **Anomalies ouvertes** | **0** (11/11 résolues) | 0 | 0 | — |

## Détail par domaine

| # | Domaine | Poids | Maturité /5 | Score pondéré | Δ V1 | Δ V2 | Δ V3 | Δ V4 | Confiance |
|---|---|---:|:---:|---:|:---:|:---:|:---:|:---:|:---:|
| 1 | Architecture et code | 10 | 4,75 | 9,5 | +1,0 | — | +0,5 | — | Élevée |
| 2 | Sécurité et RBAC | 15 | 4,93 | 14,8 | +1,5 | +0,8 | +0,5 | — | Élevée |
| 3 | Base de données et intégrité | 15 | 4,83 | 14,5 | — | +1,5 | — | +1,0 | Élevée |
| 4 | Conformité fonctionnelle | 18 | 4,72 | 17,0 | — | +4,7 | — | +1,5 | Élevée |
| 5 | Intégration des workflows | 12 | 4,79 | 11,5 | — | +3,8 | — | +0,5 | Élevée |
| 6 | Tests et robustesse | 10 | 5,00 | 10,0 | +0,5 | +4,0 | — | +0,5 | Élevée |
| 7 | UI/UX | 7 | 4,64 | 6,5 | — | — | — | +0,9 | Élevée |
| 8 | Performance | 5 | 4,5 | 4,5 | — | — | +1,0 | — | Élevée |
| 9 | Exploitation locale et fiabilité | 4 | 4,38 | 3,5 | — | — | +0,7 | — | Élevée |
| 10 | Documentation et gouvernance | 4 | 4,38 | 3,5 | — | — | +1,5 | — | Élevée |
| | **TOTAL** | **100** | | **95,3** | **+3,0** | **+14,8** | **+4,2** | **+4,4** | |

> **Leviers Vague 4 appliqués :** Base de données +1,0 (atomicité des transactions + absence d'orphelins, Cascade & SetNull — tests) ; Conformité +1,5 et Workflows +0,5 (couverture **par module** : export câblé pour chaque entité + cycles référentiels/RH/maintenance) ; Tests +0,5 (191 tests + 10 E2E, dont accessibilité — maturité maximale) ; UI/UX +0,9 (**audit WCAG 2.1 AA** passant après remédiation de contraste). **Re-contrôle :** `tsc` 0, 191 tests, 10 E2E, **build de production réussi** (middleware CSP compilé). Détail : `10_CERTIFICATION_GRADE_S.md`.

### Barème de maturité appliqué (0–5)

- **0** absent · **1** embryonnaire · **2** partiel, non fiable · **3** fonctionnel mais non prouvé de bout en bout · **4** solide, quelques écarts maîtrisés · **5** excellence démontrée et testée.

## Anomalies par sévérité

| Sévérité | Nombre | Références |
|---|:---:|---|
| **P0 — Critique** | **0** | — |
| **P1 — Haute** | **0** | — |
| **P2 — Moyenne** | **0 ouverte** · 5 résolues | AUD-001/002/003/004 (V1) ; AUD-005 (V2) |
| **P3 — Faible** | **0 ouverte · 6 résolues** | AUD-007 (V2) ; **AUD-006, AUD-008, AUD-009, AUD-010, AUD-011 (V3)** |
| **Total** | **11** (0 ouverte · **11 résolues**) | Registre `03` à jour |

> **Aucune anomalie P0/P1 n'a été identifiée.** Aucune vulnérabilité critique exploitable, aucune corruption financière ou de données avérée, aucun contrôle RBAC critique contournable n'a été démontré. C'est le principal point fort de l'audit.

## Conditions bloquant actuellement le Grade S

Le Grade S exige l'absence de condition éliminatoire **et** un score ≥ 95, adossé à un re-contrôle. **Après la Vague 4, ces exigences sont satisfaites** : score **95,3**, **0 condition éliminatoire** (les 7 sont levées, voir `10` §5), **11/11 anomalies résolues**, re-contrôle `02`–`07` rejoué (build de production inclus).

Il subsiste une **étape formelle, non technique** : la **prononciation** du Grade S demande le **contreseing d'un réviseur indépendant** (`09` §Processus). Le verdict est donc : **Grade S atteint, sous réserve de ce contreseing**. Limites continues (non bloquantes) : exhaustivité E2E écran-par-écran, conformité SYSCOHADA (expert-comptable), hygiène de l'outillage de build — voir `10` §7.

## Synthèse des principales faiblesses (ordre d'impact sur le score)

1. ~~Tests d'intégration / E2E absents~~ — **résolu V2** (intégration + E2E navigateur + CI).
2. ~~Documentation de gouvernance minimale~~ — **résolu V3** : `docs/ARCHITECTURE.md`, `SCHEMA.md`, `PERMISSIONS.md` (générée), `RUNBOOK_SAUVEGARDE.md`, `PERFORMANCE.md`.
3. ~~Performance non mesurée~~ — **résolu V3** : banc de mesure, p95 < 10 ms à 5 000 pièces.
4. ~~Couverture par module~~ — **traitée V4** : export vérifié pour chaque entité + cycles référentiels/RH/maintenance + atomicité/orphelins ; re-contrôle rejoué. Amélioration continue : exhaustivité E2E écran-par-écran.
4. ~~Contrôle « séparation des tâches » incohérent (AUD-001)~~ — **résolu Vague 1** : helper unique, branché sur l'approbation d'achat, la validation de maintenance et l'émission de facture ; exemption devis documentée.
5. ~~Hygiène des dépendances (AUD-003)~~ — **résolu Vague 1** : `zod` monté en 4.6.7 ; plus aucune vuln *high/critical* runtime (12 restantes, toutes outillage dev/build).

## Projection conditionnelle (voir `08_GRADE_S_ROADMAP.md`)

| Après… | Score projeté | Grade |
|---|---:|---|
| **Vague 1 (P2 ciblées + dépendances) — RÉALISÉE** | **71,9** | **B** |
| **Vague 2 (intégration + concurrence + E2E navigateur + CI) — RÉALISÉE** | **86,7** | **A** |
| **Vague 3 (doc, source unique, durcissements, CSP, perf) — RÉALISÉE** | **90,9** | **A** |
| **Vague 4 (couverture par module + atomicité + a11y + re-contrôle) — RÉALISÉE** | **95,3 (constaté)** | **S** *(sous réserve du contreseing)* |

> ⚠️ Projection **conditionnelle**, non acquise. Le Grade S ne sera prononcé qu'après réexécution des contrôles et preuves à l'appui (`09_GRADE_S_ACCEPTANCE.md`).
