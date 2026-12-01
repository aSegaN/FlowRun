# 03 — Registre des non-conformités

Chaque anomalie porte un identifiant unique et une preuve reproductible. Sévérités : **P0** critique · **P1** haute · **P2** moyenne · **P3** faible.

**Synthèse initiale : 0 × P0 · 0 × P1 · 5 × P2 · 6 × P3.**
**Après Vague 1 : AUD-001, AUD-002, AUD-003, AUD-004 ✅ résolus et testés.**
**Après Vague 2 : AUD-005 et AUD-007 ✅ résolus** (base de test isolée, intégration, concurrence, E2E navigateur, CI).
**Après Vague 3 : AUD-006, AUD-008, AUD-009, AUD-010, AUD-011 ✅ résolus** (throttle IP + anti-énumération ; documentation de gouvernance ; source unique du catalogue ; CSP par nonce ; magic bytes).
**Après Vague 4 : AUD-012 ✅ résolu** (contraste WCAG 2.1 AA, surfacé puis corrigé par l'audit d'accessibilité). **Les 12 anomalies sont résolues — aucune anomalie ouverte.**

---

## AUD-001 — Séparation des tâches incohérente et sur-déclarée
- **Domaine / composant :** Sécurité & RBAC / `src/lib/autorisation.ts`, `src/app/(app)/commercial/actions.ts`, `src/app/(app)/achats/actions.ts`
- **Description factuelle :** La fonction `controleSeparationDesTaches` (autorisation.ts:110) déclare, dans sa docstring, s'appliquer « aux devis, commandes, factures, demandes d'achat et paiements ». Or elle n'est **appelée que dans un seul fichier** : `equipements/maintenance-actions.ts`. Le module Achats réimplémente le contrôle **en ligne** (`achats/actions.ts:131` : blocage si `demande.creeParId === session.id`). Les validations/émissions de pièces **commerciales** (devis, commande, facture) ne comportent **aucun** contrôle de séparation.
- **Critère attendu :** Contrôle interne cohérent et centralisé ; pas de divergence code/documentation (ISO 9001 §7.5 maîtrise documentaire ; principe de séparation des fonctions).
- **Preuve :** `grep -rln controleSeparationDesTaches src/app` → 1 fichier (maintenance). `achats/actions.ts:119-131` (inline). `autorisation.ts:110` (docstring).
- **Cause probable :** Contrôle introduit tardivement, câblé au cas par cas.
- **Impact :** Risque de contournement du principe « émetteur ≠ validateur » sur les pièces commerciales engageantes ; documentation trompeuse.
- **Probabilité / criticité :** Moyenne / Moyenne → **P2**.
- **Correction recommandée :** Router toutes les validations engageantes par le helper unique, **ou** documenter explicitement pourquoi l'émission commerciale en est exemptée (l'acceptation d'un devis est un acte client). Harmoniser Achats sur le helper.
- **Critère de validation :** Chaque action de validation engageante appelle le helper ; test unitaire couvrant « créateur = validateur » refusé sur devis/commande/facture.
- **Dépendances :** Aucune.
- **Statut : ✅ Résolu (Vague 1).** Helper `controleSeparationDesTaches` désormais source unique : Achats (`achats/actions.ts` — `changerStatutDemande`) et Commercial (`commercial/actions.ts` — `facturerCommande`, `facturerDevisDirect`, émission de facture) l'appellent ; Maintenance inchangée. Docstring corrigée (périmètre réel + exemption devis documentée). **Preuve :** `tests/autorisation.test.ts` — « créateur = validateur » refusé (devis/commande/facture/demande d'achat), super-admin tracé, + test de câblage vérifiant l'appel effectif dans les deux modules.

---

## AUD-002 — Pepper de session à repli vide si variable d'environnement absente
- **Domaine / composant :** Sécurité / `src/lib/mdp.ts:58`
- **Description factuelle :** `empreinteJeton` calcule `sha256(`${FLOWRUN_SESSION_SECRET ?? ""}:${jeton}`)`. Si `FLOWRUN_SESSION_SECRET` n'est pas défini, le « pepper » est la chaîne vide : l'empreinte stockée devient un simple SHA-256 du jeton.
- **Critère attendu :** OWASP ASVS V2.4 / V3 — secrets de session robustes et obligatoires. NIST SSDF.
- **Preuve :** `src/lib/mdp.ts:58` ; aucune garde de démarrage vérifiant la présence du secret (`grep -rn FLOWRUN_SESSION_SECRET src` → usage unique, pas de validation).
- **Cause probable :** Repli pratique pour le développement local.
- **Impact :** En cas de fuite de la base **et** d'absence de secret, les jetons deviennent plus faciles à exploiter. Le jeton reste un aléa de 256 bits : impact limité, mais défense en profondeur affaiblie.
- **Probabilité / criticité :** Faible / Moyenne → **P2**.
- **Correction recommandée :** Échec au démarrage (ou avertissement bloquant hors `NODE_ENV=development`) si le secret est absent ; générer et persister un secret par défaut lors de l'installation locale.
- **Critère de validation :** Démarrage refusé en production sans secret ; test de configuration.
- **Dépendances :** Aucune.
- **Statut : ✅ Résolu (Vague 1).** `mdp.ts` : nouvelle fonction `resoudreSecretSession()` — hors `NODE_ENV=development`, l'absence du secret (ou un secret < 16 caractères) **lève une erreur** et empêche toute opération de session (donc la connexion) ; en développement, repli vide toléré mais signalé une fois. `empreinteJeton` passe par cette fonction. **Preuve :** `tests/securite.test.ts` — refus en production sans secret et avec secret trop court, acceptation d'un secret robuste, tolérance en développement.

---

## AUD-003 — Dépendances vulnérables (`npm audit`)
- **Domaine / composant :** Architecture & exploitation / `package.json`, arbre `node_modules`
- **Description factuelle :** `npm audit` signale **15 vulnérabilités (2 critiques, 8 hautes, 5 modérées)**. La majorité concerne l'**outillage de développement** (vitest/tinypool *critical* RCE, esbuild/vite *path traversal*, tsx, @vitest/mocker, postcss, sharp, prisma/@prisma/config, deepmerge-ts, effect). La seule dépendance **runtime** directement impactée : **`zod` < 4.6.6** (*high* — épuisement mémoire lors de la validation de collections contraintes surdimensionnées).
- **Critère attendu :** ISO 27001 A.12.6 / NIST SSDF PW.4 — gestion des vulnérabilités des composants.
- **Preuve :** `npm audit --json` (voir `07_TEST_EVIDENCE.md`).
- **Cause probable :** Dépendances non mises à jour depuis l'initialisation.
- **Impact :** Dev-only pour l'essentiel (surface locale) ; `zod` runtime exploitable en DoS si des tableaux non bornés étaient validés — à vérifier (les schémas FlowNRG bornent la plupart des champs).
- **Probabilité / criticité :** Moyenne / Moyenne → **P2** (abaissée car local, sans production).
- **Correction recommandée :** Mettre à jour `zod` (patch dans la ligne v3 si disponible, sinon planifier v4 avec tests de non-régression) ; mettre à jour l'outillage de test ; relancer `npm audit`. Documenter les vulnérabilités dev acceptées.
- **Critère de validation :** `npm audit` sans *high/critical* runtime ; tests verts après montée de version.
- **Dépendances :** Montée de `zod` → revalider tous les schémas.
- **Statut : ✅ Résolu (Vague 1).** `zod` monté **3.25.76 → 4.6.7** (avis GHSA-mrhx-c7xc-m3w5 corrigé). Migration v4 : `invalid_type_error` → `error` (2 sites), helper `optionnel()` rendu générique pour préserver l'inférence de type. `npm audit fix` (non destructif) appliqué à l'outillage (vitest 2.1.9, etc.). **Résultat :** 15 → 12 vulnérabilités, **0 *high/critical* parmi les dépendances runtime** (les 12 restantes sont toutes de l'outillage dev/build : vitest, vite, tinypool, prisma CLI, postcss…). **Preuve :** `tsc --noEmit` 0 erreur ; **156 tests verts** ; `npm audit` → aucune vuln runtime.

---

## AUD-004 — Accès aux pièces jointes scoping par permission globale + confidentialité uniquement
- **Domaine / composant :** Sécurité des données / `src/app/api/documents/[id]/route.ts`
- **Description factuelle :** Le service de documents exige `document.lire` et contrôle le niveau **C3** (réservé à `document.administrer`). Mais **tout** porteur de `document.lire` peut récupérer **n'importe quel** document par son `id`, y compris les pièces du **dossier d'employé** (contrats, CNI), tant qu'elles ne sont pas classées C3. Le rattachement (tiers/site/projet/collaborateur) n'est pas vérifié.
- **Critère attendu :** OWASP ASVS V4 (contrôle d'accès au niveau objet) ; minimisation d'accès aux données RH sensibles.
- **Preuve :** `route.ts` — contrôle limité à `document.lire` + confidentialité ; aucun filtrage par rattachement/catégorie RH.
- **Cause probable :** Modèle d'accès documentaire volontairement basé sur la confidentialité (C0–C3), pas sur le rattachement.
- **Impact :** Un profil disposant de `document.lire` (large) peut lire des pièces RH non classées C3.
- **Probabilité / criticité :** Moyenne / Moyenne → **P2**.
- **Correction recommandée :** Classer par défaut les pièces du dossier RH en C2/C3, **ou** exiger une permission dédiée (`dossier_rh.lire`) pour les documents rattachés à un collaborateur, **ou** vérifier le rattachement.
- **Critère de validation :** Un profil sans droit RH ne peut pas télécharger une pièce du dossier d'un employé ; test d'accès négatif.
- **Dépendances :** Lié à la politique de confidentialité par défaut (côté téléversement).
- **Statut : ✅ Résolu (Vague 1).** Double contrôle : (1) le service `api/documents/[id]` refuse (403, tracé) tout document rattaché à un collaborateur si la session ne porte pas `dossier_rh.lire`, `document.administrer` ou le profil super-admin (nouveau prédicat `peutLireDossierRh`) ; (2) au téléversement, toute pièce rattachée à un collaborateur est relevée à **C2** au minimum (`confidentialiteDossierRh`), ce qui trace les consultations. **Preuve :** `tests/autorisation.test.ts` (accès refusé avec `document.lire` seul, autorisé avec droit RH) et `tests/validation.test.ts` (plancher C2).

---

## AUD-005 — Aucun test d'intégration / end-to-end / concurrence
> **✅ Résolu (Vague 2).** Trois niveaux de preuve exécutable sont désormais en place :
> - **Intégration** (`tests/integration/`, base SQLite isolée) : les **5 chaînes métier** de `06` (commerciale, achats, projet/rentabilité, QHSE, stock) — statuts, filiation, numéros, totaux vérifiés de bout en bout.
> - **Concurrence** (AUD-007 ✅) : 40 numérotations parallèles sans doublon/trou, idempotence, plafond anti trop-perçu.
> - **E2E navigateur** (`tests/e2e/`, **Playwright** + Chromium) : parcours de connexion nominal, navigation inter-modules, et parcours **négatifs** (page protégée → redirection connexion ; `GET /api/documents/[id]` **401** sans session ; admin habilité → 404 sur id inconnu, pas 401/403).
> - **CI** : workflow `.github/workflows/ci.yml` (typage → vitest → E2E) prêt à l'emploi.
>
> Preuves : `npx vitest run` → **174 tests verts** ; `npx playwright test` → **7 tests E2E verts** ; `tsc` 0 erreur. *Amélioration qualité restante (hors anomalie) : étendre l'E2E à la couverture CRUD→export exhaustive par module.*

- **Domaine / composant :** Tests & robustesse / `tests/`, `vitest.config`
- **Description factuelle :** 139 tests, **tous unitaires** (logique pure : validation Zod, calculs ventes/achats, numérotation, autorisation, export, opérations, sécurité). **Aucun** test d'intégration base, **aucun** test de route API, **aucun** parcours end-to-end (pas de Playwright/Cypress), **aucun** test de concurrence/idempotence, peu de tests négatifs au-delà de l'unitaire.
- **Critère attendu :** ISO/IEC 25010 (testabilité, fiabilité) ; exigence explicite de l'audit (tests négatifs, concurrence, E2E, régression intermodules). **Condition éliminatoire du Grade S.**
- **Preuve :** `ls tests/` → 9 fichiers `*.test.ts` unitaires ; absence de dépendance E2E dans `package.json`.
- **Cause probable :** Priorité donnée aux règles métier unitaires.
- **Impact :** Les chaînes critiques (facturation, encaissement, achats, PV) ne disposent d'aucune garantie exécutable de bout en bout ; risque de régression intermodule non détecté.
- **Probabilité / criticité :** Élevée (manque structurel) / Moyenne → **P2**, **marquée bloquante Grade S**.
- **Correction recommandée :** Ajouter une suite d'intégration (base de test isolée) sur les chaînes métier + une poignée de tests E2E navigateur sur les parcours nominaux et négatifs ; tests de concurrence sur la numérotation et l'encaissement.
- **Critère de validation :** Les 5 chaînes de `06_WORKFLOW_VALIDATION.md` couvertes par au moins un test exécutable ; CI verte.
- **Dépendances :** Base de test isolée (déjà possible via `prisma migrate reset` sur un fichier SQLite dédié).

---

## AUD-006 — Verrouillage de connexion par compte uniquement (pas par IP)
> **✅ Résolu (Vague 3).** Limitation **par IP** ajoutée (`src/lib/anti-bruteforce.ts` : fenêtre glissante 15 min, 20 tentatives max/IP, branchée dans `connexion()`) + **égalisation du temps de réponse** contre l'énumération (`consommerTempsVerification` dans `mdp.ts` : un calcul scrypt leurre est consommé quand le compte n'existe pas). Tests : `tests/durcissement.test.ts`.
- **Domaine / composant :** Sécurité / `src/app/actions-auth.ts`
- **Description factuelle :** Après 5 échecs, blocage **du compte** 15 min. Pas de limitation par IP. Deux effets : (a) **déni de service ciblé** — un tiers peut bloquer un compte en échouant 5 fois ; (b) **énumération par le timing** — un compte inexistant renvoie avant le calcul scrypt (chemin plus court).
- **Critère attendu :** OWASP ASVS V2.2 (anti-automatisation), défense contre l'énumération.
- **Preuve :** `actions-auth.ts` — `MAX_ECHECS=5`, blocage par `utilisateur.bloqueJusqua` ; retour anticipé si `!utilisateur`.
- **Impact :** DoS ciblé possible ; fuite d'existence de compte par mesure de temps.
- **Probabilité / criticité :** Faible / Faible → **P3**.
- **Correction recommandée :** Ajouter un throttle par IP ; exécuter un hash « factice » sur compte inexistant pour égaliser le temps de réponse.
- **Critère de validation :** Temps de réponse comparable compte existant/inexistant ; limite par IP effective.

---

## AUD-007 — Concurrence SQLite non testée (atomicité sous charge parallèle)
> **✅ Résolu (Vague 2).** `src/lib/prisma.ts` applique désormais **`journal_mode = WAL`** et **`busy_timeout = 5000`** (fonction `configurerSqlite`, idempotente, exécutée au démarrage hors tests). Un test de concurrence (`tests/integration/concurrence.test.ts`) lance **40 attributions de numéro en parallèle** sans doublon ni trou, prouve l'**unicité** quand la numérotation accompagne une création concurrente (25 créations parallèles), et vérifie le **plafond anti trop-perçu** ainsi que l'**idempotence** du recalcul de règlement. Preuve : `npx vitest run tests/integration/concurrence.test.ts` → 3 tests verts.

- **Domaine / composant :** Base de données / `src/lib/numerotation.ts`, usages `$transaction`
- **Description factuelle :** 44 usages de `$transaction` (atomicité correcte au niveau conception). La numérotation est transactionnelle (`sequence.upsert` + `increment`), ce qui évite les trous. Mais le comportement sous **écritures parallèles** (SQLite mono-écrivain, risque « database is locked », `busy_timeout`, mode WAL) **n'est pas testé ni documenté**.
- **Critère attendu :** ISO/IEC 25010 (fiabilité), exigence de tests de concurrence/idempotence.
- **Preuve :** `numerotation.ts:96-108` ; absence de test de concurrence ; pas de réglage `busy_timeout`/WAL visible.
- **Impact :** Sous charge locale faible, risque négligeable ; à surveiller avant toute montée en charge.
- **Probabilité / criticité :** Faible / Faible → **P3**.
- **Correction recommandée :** Activer WAL + `busy_timeout` ; ajouter un test de concurrence sur `attribuerNumero` et l'encaissement.
- **Critère de validation :** Test parallèle (N requêtes simultanées) sans doublon de numéro ni perte.

---

## AUD-008 — Documentation de gouvernance technique minimale
> **✅ Résolu (Vague 3).** `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/PERMISSIONS.md` (**matrice générée** par `scripts/generer-permissions.ts` depuis le catalogue), `docs/RUNBOOK_SAUVEGARDE.md`, `docs/PERFORMANCE.md`.
- **Domaine / composant :** Documentation / `docs/`, `README.md`
- **Description factuelle :** Présents : `README.md` (10,9 Ko) et `docs/Journal_d_avancement.md` (détaillé). **Absents :** document d'architecture, schéma de données annoté, **matrice des permissions par rôle**, inventaire formel des modules, **procédure de sauvegarde/restauration**, registre des décisions techniques (hors journal), registre de traçabilité des anomalies.
- **Critère attendu :** ISO 9001 §7.5 (maîtrise documentaire) ; gouvernance technique.
- **Preuve :** `ls docs/` → 2 fichiers ; pas de `CLAUDE.md` ni de doc d'archi.
- **Impact :** Transfert de connaissance et exploitation dépendants du code ; reprise par un tiers difficile.
- **Probabilité / criticité :** Moyenne / Faible → **P3**.
- **Correction recommandée :** Produire : `ARCHITECTURE.md`, `SCHEMA.md`, `PERMISSIONS.md` (matrice rôle×permission générée depuis le catalogue), `RUNBOOK_SAUVEGARDE.md`.
- **Critère de validation :** Les documents existent et sont référencés ; matrice générée automatiquement.

---

## AUD-009 — Duplication du catalogue (modules/ressources/rôles) entre `catalogue.ts` et `seed.ts`
> **✅ Résolu (Vague 3).** `prisma/seed.ts` **importe** MODULES/RESSOURCES/ROLES et les helpers depuis `src/lib/catalogue.ts` (chemin relatif) ; plus aucune copie locale. Seed revérifié : 11 modules, 194 permissions, 9 rôles.
- **Domaine / composant :** Architecture & dette / `src/lib/catalogue.ts`, `prisma/seed.ts`
- **Description factuelle :** Les définitions MODULES / RESSOURCES / ROLES (libellés, descriptions, actions) sont **dupliquées** dans `catalogue.ts` (runtime) et `seed.ts` (base). La synchronisation est manuelle — elle a déjà provoqué une dérive de libellés (corrigée lors de la passe UX précédente).
- **Critère attendu :** DRY / source unique de vérité.
- **Preuve :** `catalogue.ts` (MODULES/RESSOURCES) et `seed.ts` (MODULES/RESSOURCES/ROLES) portent les mêmes données.
- **Impact :** Risque de divergence base/runtime à chaque évolution du RBAC.
- **Probabilité / criticité :** Moyenne / Faible → **P3**.
- **Correction recommandée :** `seed.ts` importe les définitions depuis `catalogue.ts` (ou l'inverse) ; une seule source.
- **Critère de validation :** Un seul endroit à modifier ; test vérifiant la cohérence catalogue ↔ base après seed.

---

## AUD-010 — CSP ne restreint pas `script-src` / `style-src`
> **✅ Résolu (Vague 3).** `src/middleware.ts` pose une **CSP par nonce** : en production `script-src 'self' 'nonce-…' 'strict-dynamic'` (+ `default-src 'self'`, `object-src 'none'`, etc.) ; nonce appliqué au script de thème (`layout.tsx`) et propagé par Next à ses scripts. En développement, politique assouplie pour le HMR. Rendu validé par l'E2E (7/7).
- **Domaine / composant :** Sécurité / `next.config.ts`
- **Description factuelle :** La CSP verrouille `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` — mais **ne contraint ni `script-src` ni `style-src`** (inline autorisé). Choix assumé en commentaire (Next injecte des scripts/styles en ligne).
- **Critère attendu :** OWASP Top 10 A03 ; défense en profondeur XSS.
- **Preuve :** `next.config.ts` — valeur CSP.
- **Impact :** En cas de faille d'injection applicative, la CSP ne constituerait pas un filet. Risque résiduel faible (validation Zod + absence d'`innerHTML` utilisateur ; un seul `dangerouslySetInnerHTML`, statique — `layout.tsx:41`/`theme.tsx`).
- **Probabilité / criticité :** Faible / Faible → **P3**.
- **Correction recommandée :** CSP à base de *nonce* lorsque la pile le permet ; à défaut, documenter le risque accepté.
- **Critère de validation :** `script-src`/`style-src` restreints ou risque formellement accepté.

---

## AUD-011 — Validation des fichiers par extension seulement (pas de magic-bytes)
> **✅ Résolu (Vague 3).** `enregistrerFichier` valide désormais les **magic bytes** (`signatureCompatible` : PDF, PNG, JPEG, WEBP, HEIC, ZIP/OOXML, OLE2) et rejette tout contenu trahissant l'extension ; les formats textuels restent acceptés ; service déjà en `attachment`. Tests : `tests/durcissement.test.ts`.
- **Domaine / composant :** Sécurité des données / `src/lib/stockage.ts`
- **Description factuelle :** Le type est déduit de l'**extension** (allowlist de 12 types) et non du contenu réel ; pas de vérification des octets d'en-tête. Les PDF/images sont servis **inline**. Le nom disque est un UUID (pas de traversée), les lectures passent par `path.basename` (anti-traversée), HTML/SVG ne sont pas dans l'allowlist.
- **Critère attendu :** Validation de contenu des téléversements (OWASP ASVS V12).
- **Preuve :** `stockage.ts` (allowlist par extension) ; `documents/[id]/route.ts` (Content-Disposition inline pour image/pdf).
- **Impact :** Faible — les types dangereux (html/svg) sont exclus ; un fichier mal typé est servi avec un `Content-Type` sûr. PDF inline peut embarquer du JS (bac à sable navigateur).
- **Probabilité / criticité :** Faible / Faible → **P3**.
- **Correction recommandée :** Vérification magic-bytes optionnelle ; `Content-Disposition: attachment` généralisé ou en-tête `Content-Security-Policy: sandbox` sur la réponse document.
- **Critère de validation :** Un fichier renommé (contenu ≠ extension) est rejeté ou servi inoffensif.

---

## AUD-012 — Contraste insuffisant (WCAG 2.1 AA) sur textes atténués
> **✅ Résolu (Vague 4).** Surfacée par l'audit axe-core introduit en V4 : plusieurs textes atténués ne respectaient pas le ratio 4.5:1 (`--texte-faible` #8695a7, titres de barre latérale, puces d'accent, libellés faibles). Remédiation par assombrissement/éclaircissement des jetons (`--texte-faible` → #5b6a7d, `--barre-laterale-titre` → #8299b2, nouveau `--accent-contraste`, alphas de barre latérale 35/45 % → 60 %). Après correction : **0 violation serious/critical** sur connexion, tableau de bord et factures. Tests : `tests/e2e/accessibilite.spec.ts`.
- **Domaine / composant :** UI/UX — accessibilité / `src/app/globals.css`, composants `badge`/`tuile`/`logo`/`barre-laterale`.
- **Preuve :** rapport axe (WCAG 2.1 AA) avant/après ; `color-contrast` ramené ≥ 4.5:1.
- **Probabilité / criticité :** — / Faible → **découverte et corrigée dans la même vague** (amélioration de qualité).

---

### Table récapitulative

| ID | Domaine | Sévérité | Composant | Bloque Grade S | Statut |
|---|---|:---:|---|:---:|:---:|
| AUD-001 | RBAC / Contrôle interne | P2 | autorisation.ts, commercial/achats | Indirect | ✅ Résolu (V1) |
| AUD-002 | Sécurité config | P2 | mdp.ts | Non | ✅ Résolu (V1) |
| AUD-003 | Dépendances | P2 | package.json | Non | ✅ Résolu (V1) |
| AUD-004 | Sécurité données | P2 | api/documents | Non | ✅ Résolu (V1) |
| AUD-005 | Tests | P2 | tests/ | **Oui** | ✅ Résolu (V2) — intégration 5 chaînes + concurrence + E2E navigateur (Playwright) + CI |
| AUD-006 | Sécurité auth | P3 | actions-auth.ts | Non | ✅ Résolu (V3) — throttle IP + hash leurre |
| AUD-007 | DB concurrence | P3 | numerotation.ts | Non | ✅ Résolu (V2) — WAL + busy_timeout + test parallèle |
| AUD-008 | Documentation | P3 | docs/ | Indirect | ✅ Résolu (V3) — ARCHITECTURE/SCHEMA/PERMISSIONS/RUNBOOK/PERFORMANCE |
| AUD-009 | Dette / DRY | P3 | catalogue.ts, seed.ts | Non | ✅ Résolu (V3) — seed importe le catalogue |
| AUD-010 | Sécurité CSP | P3 | middleware.ts | Non | ✅ Résolu (V3) — CSP par nonce |
| AUD-011 | Upload | P3 | stockage.ts | Non | ✅ Résolu (V3) — magic bytes |
| AUD-012 | UI/UX accessibilité | — | globals.css, composants | Non | ✅ Résolu (V4) — contraste WCAG AA |
