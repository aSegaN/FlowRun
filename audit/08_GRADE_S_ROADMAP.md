# 08 — Roadmap vers le Grade S

Objectif : passer de **C (68,9)** à **S (≥ 95)** sans refonte, par corrections ciblées. Les quatre vagues sont séquencées par **risque métier décroissant** puis **gain de preuve**.

## Matrice Impact × Effort × Risque

| ID | Action | Impact score | Effort | Risque de régression | Priorité |
|---|---|:---:|:---:|:---:|:---:|
| AUD-005 | Tests intégration + E2E + concurrence des 5 chaînes | **Élevé (+8 à +12)** | Élevé | Faible | **1** |
| AUD-001 | Harmoniser la séparation des tâches | Moyen (+1) | Faible | Faible | **1** |
| AUD-003 | Mettre à jour `zod` (+ outillage dev) | Moyen (+1) | Moyen | Moyen (schémas) | **1** |
| AUD-002 | Secret de session obligatoire hors dev | Faible (+0,5) | Faible | Faible | **1** |
| AUD-004 | Scoping documents RH | Moyen (+1) | Faible | Faible | **2** |
| AUD-008 | Documentation de gouvernance | Moyen (+2) | Moyen | Nul | **3** |
| AUD-009 | Source unique du catalogue | Faible (+0,5) | Faible | Faible | **3** |
| AUD-006 | Throttle IP + hash factice | Faible | Faible | Faible | **3** |
| AUD-007 | WAL + busy_timeout + test concurrence | Faible | Faible | Faible | **2** |
| AUD-010 | CSP nonce | Faible | Moyen | Moyen | **4** |
| AUD-011 | Magic-bytes / attachment | Faible | Faible | Faible | **4** |

---

## Vague 1 — Élimination des risques ciblés *(→ Grade B)* — ✅ RÉALISÉE (score 71,9)

| Action | Anomalie | Priorité | Responsable | Composants | Modification attendue | Prérequis | Effort | Régression | Test d'acceptation | Impact score | Statut |
|---|---|:---:|---|---|---|---|:---:|:---:|---|:---:|:---:|
| Harmoniser séparation des tâches | AUD-001 | P2 | Architecte | `autorisation.ts`, `commercial/actions.ts`, `achats/actions.ts` | Router validations engageantes par le helper OU documenter l'exemption commerciale ; aligner Achats | — | Faible | Faible | Test « créateur = validateur » refusé | +1 | ☑ |
| Secret de session obligatoire | AUD-002 | P2 | DevSecOps | `mdp.ts`, bootstrap | Échec/averto hors `development` si secret absent | — | Faible | Faible | Démarrage refusé sans secret (prod) | +0,5 | ☑ |
| Mettre à jour `zod` + outillage | AUD-003 | P2 | SRE | `package.json` | Monter `zod`, relancer `npm audit`, revalider schémas | Tests verts | Moyen | Moyen | `npm audit` sans high/critical runtime | +1 | ☑ |
| Scoping documents RH | AUD-004 | P2 | Sécurité | `api/documents`, téléversement RH | Pièces RH en C2/C3 par défaut ou permission dédiée | — | Faible | Faible | Accès RH refusé sans droit | +1 | ☑ |

> **Réalisation Vague 1 (preuves) :** AUD-001 — helper `controleSeparationDesTaches` unique, branché sur Achats + émission de facture ; exemption devis documentée. AUD-002 — `resoudreSecretSession()` lève hors développement si secret absent/faible. AUD-003 — `zod` 4.6.7, 0 vuln *high/critical* runtime. AUD-004 — prédicat `peutLireDossierRh` + plancher C2 des pièces RH. **Vérification :** `tsc --noEmit` 0 erreur, **156 tests verts** (139 → +17 tests d'acceptation), `npm audit` sans *high/critical* runtime. Chaque test d'acceptation de cette vague est couvert.

## Vague 2 — Fiabilisation *(→ Grade A)* — ✅ RÉALISÉE (score 86,7, Grade A)

| Action | Anomalie | Priorité | Responsable | Composants | Modification attendue | Prérequis | Effort | Régression | Test d'acceptation | Impact | Statut |
|---|---|:---:|---|---|---|---|:---:|:---:|---|:---:|:---:|
| Suite d'intégration (base isolée) | AUD-005 | P2 | QA Lead | `tests/integration/` | Couvrir les 5 chaînes (création→validation→clôture) | Base SQLite de test | Élevé | Faible | Chaînes vertes | +6 | ☑ |
| Tests E2E navigateur | AUD-005 | P2 | QA | Playwright | Parcours nominaux + **négatifs** (contournement UI→API) | Suite d'intégration | Élevé | Faible | Accès direct API refusé | +3 | ☑ (7 tests Playwright verts + CI) |
| Tests concurrence/idempotence | AUD-007 | P3 | SRE | `numerotation`, encaissement | N requêtes parallèles sans doublon | WAL+busy_timeout | Moyen | Faible | Aucun numéro dupliqué | +1 | ☑ |
| Confirmer valorisation temps→coût | Chaîne 3 | — | Architecte | `rentabilite.ts`, feuilles de temps | Câbler ou documenter | — | Moyen | Moyen | Coût projet reflète le temps | +1 | ☑ (documenté hors périmètre + prouvé) |

> **Réalisation Vague 2 (preuves) :** base SQLite de test **isolée** ; **5 chaînes** couvertes par tests d'intégration ; **AUD-007** résolu (WAL + `busy_timeout` dans `prisma.ts` + 40 numérotations parallèles sans doublon/trou) ; **valorisation temps→coût** tranchée hors périmètre (documentée + prouvée) ; **test négatif API** (401/403 sur `GET /api/documents/[id]`) ; **E2E navigateur** (Playwright + Chromium, base dédiée seedée, 7 tests : connexion, navigation, parcours négatifs) ; **CI** `.github/workflows/ci.yml`. **Vérification :** `tsc` 0 erreur, **174 tests** + **7 E2E** verts. **AUD-005 levé → Grade A (86,7).** Reste pour le Grade S : couverture CRUD→export exhaustive par module, performance, documentation (Vague 3).

## Vague 3 — Excellence *(consolidation vers S)* — ✅ RÉALISÉE (score 90,9)

| Action | Anomalie | Priorité | Composants | Modification attendue | Impact | Statut |
|---|---|:---:|---|---|:---:|:---:|
| Documentation de gouvernance | AUD-008 | P3 | `docs/` | ARCHITECTURE, SCHEMA, PERMISSIONS (matrice générée), RUNBOOK sauvegarde/restauration | +2 | ☑ |
| Source unique du catalogue | AUD-009 | P3 | `catalogue.ts`, `seed.ts` | `seed` importe depuis `catalogue` | +0,5 | ☑ |
| Durcissements sécurité résiduels | AUD-006/010/011 | P3 | auth, `middleware`, `stockage` | throttle IP, CSP nonce, magic-bytes/attachment | +0,5 | ☑ |
| Mesures de performance | Domaine 8 | — | listes/rapports | Jeux de volume croissants, mesures p95 | +0,5 | ☑ |

> **Réalisation Vague 3 (preuves) :** doc `docs/` (ARCHITECTURE, SCHEMA, **PERMISSIONS générée** via `scripts/generer-permissions.ts`, RUNBOOK, PERFORMANCE) ; `seed.ts` importe `src/lib/catalogue.ts` (source unique, revérifié 11/194/9) ; `anti-bruteforce.ts` (throttle IP) + `consommerTempsVerification` (anti-énumération) ; `middleware.ts` (CSP par nonce, rendu validé par l'E2E 7/7) ; `signatureCompatible` (magic bytes à l'upload) ; banc `scripts/benchmark.ts` (p95 < 10 ms à 5 000 pièces). **Vérification :** `tsc` 0 erreur, **182 tests** + **7 E2E** verts. **Toutes les anomalies (AUD-001→011) sont résolues → Grade A (90,9).** Reste pour le S : couverture CRUD→export exhaustive par module + re-contrôle (Vague 4).

## Vague 4 — Certification interne Grade S — ✅ RÉALISÉE (score 95,3)

| Action | Modification attendue | Critère | Statut |
|---|---|---|:---:|
| Couverture par module | Export + cycles référentiels/RH/maintenance | Tests verts | ☑ |
| Atomicité & orphelins | Rollback transaction, Cascade/SetNull | Tests verts | ☑ |
| Accessibilité | Audit axe WCAG 2.1 AA + remédiation contraste | 0 serious/critical | ☑ |
| Réexécution des contrôles | Rejouer `02`–`07` (dont build prod) | Preuves à jour | ☑ |
| Non-régression | Intégration + E2E vertes | 0 échec (191 + 10) | ☑ |
| Recalcul du score | Recomputer `02` | **95,3 ≥ 95** et 0 condition éliminatoire | ☑ |
| Validation des preuves | Chaque note adossée à une preuve | `10_CERTIFICATION_GRADE_S.md` | ☑ |
| Contreseing réviseur indépendant | Prononciation formelle | étape **humaine** restante | ⬜ |

> **Réalisation Vague 4 :** couverture par module (`couverture-modules.test.ts`), intégrité (`integrite.test.ts`), accessibilité (`accessibilite.spec.ts`) + remédiation de contraste (tokens `--texte-faible`/`--barre-laterale-titre`/`--accent-contraste`). **Re-contrôle :** `tsc` 0 · **191 tests** · **10 E2E** (dont a11y) · **build de production réussi** (middleware CSP compilé) · `npm audit` sans vuln runtime exploitable. **Score 95,3 → Grade S** (sous réserve du contreseing). Détail : `10_CERTIFICATION_GRADE_S.md`.

## Projection conditionnelle du score

| Jalon | Domaines améliorés | Score projeté | Grade |
|---|---|---:|:---:|
| **Après Vague 1 — RÉALISÉ** | Architecture +1,0 · Sécurité +1,5 · Tests +0,5 | **71,9 (constaté)** | **B** |
| **Après Vague 2 — RÉALISÉ** | Sécurité +0,8 · Intégrité +1,5 · Conformité +4,7 · Workflows +3,8 · Tests +4,0 | **86,7 (constaté)** | **A** |
| **Après Vague 3 — RÉALISÉ** | Architecture +0,5 · Sécurité +0,5 · Perf +1,0 · Exploitation +0,7 · Doc +1,5 | **90,9 (constaté)** | **A** |
| **Après Vague 4 — RÉALISÉ** | Intégrité +1,0 · Conformité +1,5 · Workflows +0,5 · Tests +0,5 · UI +0,9 | **95,3 (constaté)** | **S** *(sous réserve du contreseing)* |

> ⚠️ **Projection, non résultat.** Le Grade S n'est prononcé qu'au terme de la Vague 4, preuves à l'appui (`09_GRADE_S_ACCEPTANCE.md`).

## Corrections indispensables vs facultatives
- **Indispensables au Grade S :** ~~AUD-005 (tests)~~ ✅ V2, ~~AUD-001 (séparation)~~ ✅ V1, ~~AUD-008 (doc)~~ ✅ V3. Reste : **couverture E2E exhaustive par module** + re-contrôle (V4).
- **Fortement recommandées :** ~~AUD-002, AUD-003, AUD-004~~ ✅ V1, ~~AUD-007~~ ✅ V2.
- **Facultatives (dette/défense en profondeur) :** ~~AUD-006, AUD-009, AUD-010, AUD-011~~ ✅ V3.

**Aucune refonte n'est requise** : toutes les actions sont ciblées et additives.
