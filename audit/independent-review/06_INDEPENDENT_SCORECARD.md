# 06 — Scorecard indépendant recalculé

> Axe 6 du mandat. Le barème initial est **intégralement conservé** : mêmes 10 domaines, mêmes
> pondérations, même échelle de maturité 0–5. Seules les **maturités attribuées** sont réévaluées, et
> chacune est adossée à une preuve réexécutée. L'objectif est la comparabilité, pas la sévérité.
>
> **Barème de maturité (inchangé)** — 0 absent · 1 embryonnaire · 2 partiel, non fiable ·
> 3 fonctionnel mais non prouvé de bout en bout · 4 solide, quelques écarts maîtrisés ·
> 5 excellence démontrée et testée.

---

## 1. Résultat global

| Indicateur | Audit initial | **Contre-audit** | Écart |
|---|---:|---:|---:|
| **Score global** | **95,3 / 100** | **72,3 / 100** | **−23,0** |
| **Grade** | S (conditionnel) | **Grade S rejeté** — B | — |
| Anomalies P0 ouvertes | 0 | **0** | = |
| Anomalies P1 ouvertes | 0 | **4** | +4 |
| Anomalies P2 ouvertes | 0 | **5** | +5 |
| Anomalies P3 ouvertes | 0 | **8** | +8 |
| Conditions éliminatoires non levées | 0 | **4** (n° 1, 3, 4, 6/7) | +4 |
| Couverture d'audit | ~95 % (non reconstituable) | ~60 %, ciblée par les risques | — |

---

## 2. Détail par domaine

| # | Domaine | Poids | Maturité initiale | Score initial | **Maturité indépendante** | **Score indépendant** | Δ | Confiance |
|---|---|---:|:---:|---:|:---:|---:|---:|:---:|
| 1 | Architecture et code | 10 | 4,75 | 9,5 | **4,50** | **9,0** | −0,5 | Élevée |
| 2 | Sécurité et RBAC | 15 | 4,93 | 14,8 | **3,60** | **10,8** | −4,0 | Élevée |
| 3 | Base de données et intégrité | 15 | 4,83 | 14,5 | **3,00** | **9,0** | −5,5 | Élevée |
| 4 | Conformité fonctionnelle | 18 | 4,72 | 17,0 | **4,00** | **14,4** | −2,6 | **Moyenne** |
| 5 | Intégration des workflows | 12 | 4,79 | 11,5 | **3,40** | **8,2** | −3,3 | Élevée |
| 6 | Tests et robustesse | 10 | 5,00 | 10,0 | **3,20** | **6,4** | −3,6 | Élevée |
| 7 | UI/UX | 7 | 4,64 | 6,5 | **3,80** | **5,3** | −1,2 | Élevée |
| 8 | Performance | 5 | 4,50 | 4,5 | **4,00** | **4,0** | −0,5 | Élevée |
| 9 | Exploitation locale et fiabilité | 4 | 4,38 | 3,5 | **3,50** | **2,8** | −0,7 | Élevée |
| 10 | Documentation et gouvernance | 4 | 4,38 | 3,5 | **3,00** | **2,4** | −1,1 | Élevée |
| | **TOTAL** | **100** | | **95,3** | | **72,3** | **−23,0** | |

Vérification arithmétique : 9,0 + 10,8 + 9,0 + 14,4 + 8,2 + 6,4 + 5,3 + 4,0 + 2,8 + 2,4 = **72,3**.

---

## 3. Justification domaine par domaine

### Domaine 1 — Architecture et code · 10 pts · 4,75 → **4,50** (9,5 → 9,0)

**Confirmé.** Structure App Router cohérente, séparation `lib`/`app` nette, `server-only` appliqué,
typage strict sans erreur, code commenté en français de façon utile, 227 fichiers pour 30 822 lignes
sans duplication massive. Inventaire structurel de `audit/07` recompté exact.

**Retenue (−0,25).** Incohérence architecturale réelle : neuf actions exportées court-circuitent le
garde central au profit d'un contrôle manuel (CA-05), ce qui brise l'invariant que l'architecture
documente elle-même. Champ de schéma mort (`Depense.justificatif`, CA-12). Lien construit avec un
caractère accentué pointant une route sans accent (CA-11).

**Preuves :** `tsc` exit 0 ; inventaire `grep` ; `autorisation.ts:9-12` vs les 9 actions listées en `03` §B.2.

### Domaine 2 — Sécurité et RBAC · 15 pts · 4,93 → **3,60** (14,8 → 10,8)

**Confirmé — et c'est substantiel.** scrypt N=32768 avec `timingSafeEqual`, stockage de la seule
empreinte SHA-256 du jeton avec *pepper* obligatoire hors développement, cookie `httpOnly`/`sameSite`,
révocation des autres sessions au changement de mot de passe, verrouillage anti-bruteforce par IP avec
temps de réponse égalisé, CSP par nonce, en-têtes complets vérifiés par `curl`, téléversements
durcis (allowlist, 8 Mo, nom UUID, *magic bytes*), 4/4 routes API gardées par le double verrou,
recherche transverse filtrée famille par famille sans fuite, séparation des tâches effectivement
branchée sur les 4 actes engageants. Les 12 vulnérabilités ne sont **pas atteignables** au runtime.

**Retenues (−1,33).** CA-03 (**P1**) : divulgation démontrée en HTTP des métadonnées de documents C3
et de dossiers RH nominatifs à un profil ne portant que `document.lire` — la remédiation AUD-004 ne
couvre que le service du fichier. CA-05 (**P2**) : 9 actions sensibles n'appliquent qu'un des deux
verrous annoncés obligatoires, dont 4 suppressions physiques et l'annulation de facture, avec refus
silencieux non tracés. Refus d'autorisation sur actions non journalisés. CA-13 : accès module
*fail-open* pour un utilisateur sans rôle. CA-15 : exemption super-administrateur de la séparation des
tâches non signalée dans la synthèse. CA-16/CA-17 : réserves mineures (CSP hors `/api`, signature
`heic`).

Une maturité de 4,93/5 supposait l'absence de contournement démontré. Un contournement l'a été.
3,60 reflète « solide, mais un écart majeur non maîtrisé ».

**Preuves :** `03_SECURITY_DEPENDENCY_REVIEW.md` §B.2, §B.3 (journal HTTP complet), §B.5.

### Domaine 3 — Base de données et intégrité · 15 pts · 4,83 → **3,00** (14,5 → 9,0)

**Confirmé.** 43 modèles, 74 index, 31 contraintes d'unicité, 58 relations, 44 transactions ;
numérotation transactionnelle sans trou avec rollback prouvé ; aucune suppression physique de pièce
dans tout `src/` ; immutabilité des pièces émises ; annulation refusée si des encaissements sont
imputés ; idempotence du recalcul de règlement ; arithmétique monétaire entière correcte ; WAL +
`busy_timeout` appliqués ; `SetNull` non atteignable par l'application, avec contrôle compensatoire
réel (numéro de facture dénormalisé dans le libellé du mouvement).

**Retenues (−1,83).** Les deux invariantes financières les plus structurantes ne sont pas des
invariantes : CA-01 (**P1**, trop-perçu client **et** sur-paiement fournisseur enregistrables,
400 000 constatés sur une facture de 100 000) et CA-02 (**P1**, avoirs cumulés non plafonnés,
déterministe, 3 avoirs de 100 000 sur une facture de 100 000, statut `PAYEE` conservé et reste affiché
à 0). CA-04 (**P1**) : destruction définitive d'un document sans protection des justificatifs
d'opérations validées. Aucune contrainte `CHECK` ne borne les montants en base : les invariantes
reposent entièrement sur du code applicatif non testé.

C'est le domaine le plus dégradé parce qu'il porte les deux atteintes **reproductibles** à l'intégrité
financière, toutes deux déclarées *« Conforme vérifié »* dans `audit/05` §F.

**Preuves :** `04_FINANCIAL_INTEGRITY_REVIEW.md` §2, §3, §4 (journaux d'exécution complets).

### Domaine 4 — Conformité fonctionnelle · 18 pts · 4,72 → **4,00** (17,0 → 14,4)

**Confirmé.** Couverture fonctionnelle large et cohérente : 88 pages, 11 modules, cycles de vie
complets sur commercial, achats, projets/opérations, finances, RH, QHSE, stocks, équipements,
documents, administration. Les machines à états sont implémentées et correctement testées en logique
pure. Export CSV câblé pour chaque entité du registre.

**Retenues (−0,72).** Les preuves de conformité ne traversent pas le produit (CA-06), donc la
conformité est **constatée par inspection** et non démontrée. Défauts concrets relevés au passage :
statut de facture silencieusement faux après sur-imputation (CA-02) ; lien de recherche équipement
vers `/équipements/[id]` → 404 (CA-11) ; `Depense.justificatif` déclaré au schéma mais jamais
implémenté — aucune dépense ne peut porter de justificatif (CA-12).

**Confiance : Moyenne.** Le contre-audit est *risk-based* et n'a pas réaudité les 11 modules
fonction par fonction. La maturité de 4,00 traduit « solide, écarts maîtrisés » avec la réserve
explicite que ce domaine est le moins couvert **des deux côtés**.

**Preuves :** `02_EVIDENCE_VERIFICATION.md` §2.9 ; `05_TEST_COVERAGE_REVIEW.md` §2 ; `api/recherche/route.ts:148`.

### Domaine 5 — Intégration des workflows · 12 pts · 4,79 → **3,40** (11,5 → 8,2)

**Confirmé.** Les 5 chaînes intermodules de `audit/06` existent réellement dans le code, avec
filiation (`pieceSourceId`), propagation de statut et numérotation cohérente. Chaque chaîne dispose
d'un test d'intégration vert sur base isolée.

**Retenues (−1,39).** Les tests de chaîne **réimplémentent** la logique des server actions — leur
docstring l'énonce (`chaine-commerciale.test.ts:15`) — donc les workflows sont vérifiés au niveau de
la base, pas au niveau du produit. Les 10 tests E2E ne parcourent **aucun** workflow métier : ni
création de devis, ni émission de facture, ni encaissement. Maturité 3 = « fonctionnel mais non prouvé
de bout en bout » : c'est exactement l'état constaté, relevé à 3,40 pour créditer la qualité réelle des
tests d'intégration au niveau base.

**Preuves :** `05_TEST_COVERAGE_REVIEW.md` §2.2 ; contenu des 3 fichiers `tests/e2e/*.spec.ts`.

### Domaine 6 — Tests et robustesse · 10 pts · 5,00 → **3,20** (10,0 → 6,4)

**Confirmé.** 191 tests verts, 18 fichiers, **0 test ignoré**, 470 assertions (2,5 par test),
isolation de base exemplaire (base jetable créée puis détruite, jamais la base de développement),
10 tests E2E verts, tests négatifs réels sur la route documents et sur les transitions interdites,
test d'atomicité pertinent.

**Retenues (−1,80).** 0 server action sur ~95 exécutée ; 1 route API sur 4 ; un test de « câblage »
qui vérifie qu'un fichier **contient une sous-chaîne** ; un `it.each` de 4 cas invoquant la fonction
avec des arguments identiques ; un test de « cycle de maintenance » composé de trois `prisma.update`
bruts, qui resterait vert si l'action réelle était supprimée ; test de concurrence exécuté sous
`connection_limit=1` alors que le pool applicatif est parallèle (CA-09) ; plafond anti trop-perçu testé
séquentiellement seulement ; aucune couverture de code mesurée.

**La maturité 5,00/5 — « excellence démontrée et testée », valeur maximale du barème — n'est pas
soutenable** : les quatre P1 de ce contre-audit vivent dans du code que la suite ne traverse pas.
C'est l'écart le plus significatif en termes de méthode.

**Preuves :** `05_TEST_COVERAGE_REVIEW.md` intégral.

### Domaine 7 — UI/UX · 7 pts · 4,64 → **3,80** (6,5 → 5,3)

**Confirmé.** 22 des 25 pages auditées par le contre-audit sont **propres** au regard d'axe-core
(wcag2a/2aa/21a/21aa, impacts *serious*/*critical*), y compris toutes les listes et toutes les pages
d'administration. Aucune violation *moderate* ou *minor* détectée non plus sur la page examinée en
détail. Composants cohérents, thème clair/sombre, badges et tableaux réutilisés.

**Retenues (−0,84).** CA-07 (**P2**) : le même contrôle étendu de 3 à 25 pages révèle **4 violations
*serious*** sur 3 pages de formulaire — contraste mesuré **3,43:1** pour 4,5:1 requis (WCAG 1.4.3 AA,
#0795c4 sur #ffffff) et lien non distinguable autrement que par la couleur (WCAG 1.4.1 A). La
remédiation de contraste (AUD-012) est incomplète sur le jeton `--accent`. Aucun test de navigation
clavier, de messages d'erreur de formulaire ni de composants interactifs n'existe, alors que `audit/02`
crédite « audit WCAG 2.1 AA passant ».

**Preuves :** `02_EVIDENCE_VERIFICATION.md` §2.7 (relevé des 25 pages et détail des violations).

### Domaine 8 — Performance · 5 pts · 4,50 → **4,00** (4,5 → 4,0)

**Confirmé — et le contre-audit renforce la conclusion.** Le banc rejoué donne p95 de 0,3 à 4,2 ms à
5 000 pièces. Les requêtes **plus réalistes** ajoutées par le contre-audit (jointures client+projet,
page profonde `skip 4950`, N+1 simulé sur 50 factures) restent entre 5,3 et 6,9 ms : la conclusion
« p95 < 10 ms » **résiste au contre-contrôle**. 74 index présents, agrégats `groupBy` batchés.

**Retenues (−0,50).** CA-10 (P3) : une des quatre mesures du banc (« Rentabilité d'un projet ») filtre
sur `projetId: "PRJ-B-10"` alors que les projets sont créés avec `code = PRJ-B-10` et un `id` cuid —
le filtre ne matche **aucune ligne** (vérifié : 0 contre 25). Le banc n'importe aucun module `src/`
et mesure des requêtes **réécrites à la main**, pas les chemins applicatifs. Aucune mesure au niveau
HTTP ni de rendu de page. 5 000 pièces est un volume modeste pour un ERP.

**Preuves :** `02_EVIDENCE_VERIFICATION.md` §2.8 ; `scripts/benchmark.ts:64-66`.

### Domaine 9 — Exploitation locale et fiabilité · 4 pts · 4,38 → **3,50** (3,5 → 2,8)

**Confirmé.** Script de sauvegarde par `VACUUM INTO` (méthode correcte pour SQLite à chaud),
runbook de sauvegarde/restauration présent, base volontairement hors Google Drive pour éviter la
corruption par synchronisation — décision justifiée et documentée, durcissement WAL + `busy_timeout`.

**Retenues (−0,88).** CA-08 (P2) : le workflow CI existe mais **le projet n'est pas un dépôt git**
(`git rev-parse` → *not a git repository*), donc la CI n'a **jamais** été exécutée et aucune preuve de
l'audit initial n'est adossée à une exécution CI ; sa garde sécurité est `continue-on-error: true`
et la commande qu'elle exécute sort en **code 1**. Aucune restauration de sauvegarde testée.

**Preuves :** `.github/workflows/ci.yml:38-41` ; `npm audit --omit=dev --audit-level=high` → exit 1.

### Domaine 10 — Documentation et gouvernance · 4 pts · 4,38 → **3,00** (3,5 → 2,4)

**Confirmé.** Six documents de référence réels et à jour (`ARCHITECTURE`, `SCHEMA`, `PERMISSIONS`
générée depuis le catalogue, `RUNBOOK_SAUVEGARDE`, `PERFORMANCE`, journal d'avancement), registre
d'anomalies tenu avec statuts, code abondamment commenté. C'est au-dessus de la moyenne des projets
de cette taille.

**Retenues (−1,38) — elles portent sur la gouvernance de l'audit, non sur la documentation
technique.** Plusieurs contrôles sont déclarés *« Conforme vérifié »* alors que le contre-audit les
infirme par simulation (plafond anti trop-perçu, annulation/double facturation, cloisonnement
documentaire, double verrou). Le chiffre de « ~95 % de couverture d'audit » n'est adossé à aucune
méthode reconstituable. Et surtout **CA-14** : la grille d'acceptation `audit/09` comporte **deux
cases non cochées** (cas multi-taux de TVA de bout en bout ; conformité SYSCOHADA) alors que le même
document énonce *« Toute case non cochée interdit le Grade S, quelle que soit la qualité du design »*
et conclut simultanément « 0 condition éliminatoire ». L'audit initial se contredit sur son propre
critère d'arrêt.

**Preuves :** `audit/09_GRADE_S_ACCEPTANCE.md` (section Finance, 2 cases `[ ]`, vs §Processus
étape 3) ; `audit/05` §F ; `audit/02`.

---

## 4. Décomposition de l'écart de −23,0 points

| Origine de l'écart | Points | Part |
|---|---:|---:|
| Intégrité financière — CA-01, CA-02, CA-04 (domaine 3) | **−5,5** | 24 % |
| Sécurité et RBAC — CA-03, CA-05 (domaine 2) | **−4,0** | 17 % |
| Niveau de preuve des tests — CA-06, CA-09 (domaine 6) | **−3,6** | 16 % |
| Workflows non prouvés via le produit (domaine 5) | **−3,3** | 14 % |
| Conformité fonctionnelle, preuve indirecte (domaine 4) | **−2,6** | 11 % |
| Accessibilité — CA-07 (domaine 7) | **−1,2** | 5 % |
| Gouvernance de l'audit — CA-14 (domaine 10) | **−1,1** | 5 % |
| Exploitation, CI jamais exécutée — CA-08 (domaine 9) | **−0,7** | 3 % |
| Architecture, performance (domaines 1 et 8) | **−1,0** | 4 % |
| **Total** | **−23,0** | 100 % |

**Lecture.** Les deux tiers de l'écart (−16,4) proviennent de **quatre domaines liés entre eux** :
des défauts réels d'intégrité et de cloisonnement (domaines 2 et 3), et le niveau de preuve
insuffisant qui a permis de ne pas les voir (domaines 5 et 6). Ce ne sont pas des divergences
d'appréciation : trois des quatre P1 ont été **reproduites par exécution**.

---

## 5. Notes jugées excessives dans l'audit initial

| Domaine | Note initiale | Problème |
|---|---:|---|
| **Tests et robustesse** | **5,00/5** | Valeur **maximale** du barème (« excellence démontrée et testée ») attribuée à une suite qui n'exécute **aucune** server action, teste 1 route API sur 4, et dont trois tests ont une valeur probante quasi nulle. C'est la note la moins défendable du scorecard. |
| Sécurité et RBAC | 4,93/5 | Suppose l'absence de contournement démontré, alors qu'un contournement l'est (CA-03) et qu'un invariant documenté « obligatoire » est violé par 9 actions (CA-05). |
| Base de données et intégrité | 4,83/5 | Deux invariantes financières structurantes sont contournables, l'une sans aucune concurrence. |
| Intégration des workflows | 4,79/5 | Aucun workflow n'est parcouru via le produit. |
| Conformité fonctionnelle | 4,72/5 | Conformité constatée par inspection, pas démontrée par exécution. |

**À l'inverse, deux notes sont justes ou prudentes** : Performance (4,50 — la conclusion résiste au
contre-contrôle, le contre-audit ne retire que 0,50 pour le défaut d'instrument) et Architecture
(4,75 — le code est effectivement de bonne tenue).

---

## 6. Conditions éliminatoires — état indépendant

| # | Condition (`audit/09`) | État déclaré | **État indépendant** | Preuve |
|---|---|:---:|:---:|---|
| 1 | Aucune anomalie **P0/P1** ouverte | ✅ | ❌ **4 P1 ouvertes** | CA-01 à CA-04 |
| 2 | Aucune vulnérabilité critique/élevée **exploitable** | ✅ | ✅ **levée** | Aucun paquet vulnérable atteignable au runtime (`03` §A.2, §A.3) |
| 3 | Aucun risque avéré de **corruption financière** | ✅ | ❌ **infirmée** | 400 000 encaissés sur 100 000 ; 3 avoirs de 100 000 sur 100 000 |
| 4 | Aucun **contrôle RBAC critique contournable** | ✅ | ❌ **infirmée** | Fuite C3 + RH en HTTP ; verrou module absent de 9 actions |
| 5 | Aucun **workflow métier essentiel non fonctionnel** | ✅ | ✅ **levée** | Aucun workflow cassé constaté ; les 5 chaînes fonctionnent |
| 6 | **Tests probants** sur les mécanismes critiques | ✅ | ❌ **non établie** | 0 server action testée ; plafonds et gardes jamais exercés |
| 7 | **Couverture d'audit suffisante** pour conclure | ✅ | ⚠️ **non conclue** | Méthode des « ~95 % » non reconstituable ; a11y 3/88 pages |
| — | *(critère propre à `09`)* Toute case de la grille cochée | ✅ | ❌ **infirmée** | 2 cases `[ ]` subsistent dans `09` (CA-14) |

**4 conditions éliminatoires non levées, 1 non conclue.**

---

## 7. Projection après correction

Si les quatre P1 et les cinq P2 sont corrigés **et** couverts par des tests appelant le code
applicatif réel (conditions détaillées dans `07_CORRECTIVE_ACTION_PLAN.md`) :

| Domaine | Poids | Contre-audit | Projeté | Levier |
|---|---:|---:|---:|---|
| Architecture et code | 10 | 9,0 | 9,5 | garde unique rétabli sur les 9 actions |
| Sécurité et RBAC | 15 | 10,8 | 14,0 | cloisonnement des listes et exports ; double verrou partout ; refus tracés |
| Base de données et intégrité | 15 | 9,0 | 13,5 | plafonds atomiques et cumulatifs ; justificatifs protégés |
| Conformité fonctionnelle | 18 | 14,4 | 16,2 | défauts fonctionnels corrigés ; preuves par exécution |
| Intégration des workflows | 12 | 8,2 | 10,2 | E2E métier sur les 5 chaînes |
| Tests et robustesse | 10 | 6,4 | 8,5 | actions réelles exécutées ; concurrence en conditions réelles |
| UI/UX | 7 | 5,3 | 6,3 | contraste `--accent` corrigé ; a11y sur ≥ 20 pages |
| Performance | 5 | 4,0 | 4,5 | banc corrigé et mesure HTTP |
| Exploitation locale | 4 | 2,8 | 3,5 | dépôt versionné, CI exécutée, garde bloquante |
| Documentation et gouvernance | 4 | 2,4 | 3,2 | déclarations alignées sur les preuves ; grille cohérente |
| **TOTAL** | **100** | **72,3** | **≈ 89,4** | |

**Grade projeté : A solide (≈ 89–91).** L'atteinte de 95 exigerait, au-delà des corrections, un
**changement de nature des preuves** : couverture de code mesurée, E2E métier exhaustif,
matrice exigences → tests, et validation SYSCOHADA par un expert-comptable. Le Grade S n'est pas hors
d'atteinte, mais il demande un travail de **démonstration**, pas seulement de correction.

---

## 8. Niveau de confiance du score indépendant

| Élément | Confiance | Fondement |
|---|:---:|---|
| Les 4 P1 (domaines 2 et 3) | **Élevée** | 3 reproduites par exécution, 1 par lecture de code sans ambiguïté |
| Domaines 6, 5, 7, 8, 9, 10 | **Élevée** | mesures directes et exhaustives sur le périmètre concerné |
| Domaine 1 | **Élevée** | inventaire exhaustif |
| **Domaine 4 (18 pts — le plus lourd)** | **Moyenne** | audit *risk-based*, les 11 modules n'ont pas été réaudités fonction par fonction |
| **Score global 72,3** | **Moyenne-haute** | une réévaluation du seul domaine 4 à 4,50 porterait le total à **74,1** ; à 5,00, à **75,9**. Le verdict ne change dans aucun cas. |

**Sensibilité du verdict.** Même dans l'hypothèse la plus favorable au produit — domaine 4 à 5,00 et
domaine 8 maintenu à 4,50 — le score reste à **76,4/100**, soit **18,6 points sous le seuil**. Et
l'existence d'une seule P1 ouverte suffit, par la règle de `audit/09` elle-même, à interdire le
Grade S indépendamment du score. **Le verdict est robuste.**
