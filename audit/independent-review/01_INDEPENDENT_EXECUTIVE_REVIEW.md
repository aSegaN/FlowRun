# 01 — Revue exécutive indépendante (contre-audit)

> **Objet** — Contre-audit indépendant de FlowNRG ERP (FlowRun), mandaté pour vérifier si le
> **Grade S conditionnel (95,3/100)** prononcé par l'audit interne est objectivement justifié.
> **Date du contre-audit :** 30 novembre 2026. **Auditeur :** audit automatisé conduit par une IA
> (Claude, Anthropic), sans intervention de l'équipe ayant développé ou audité le produit.
> **Posture :** contradictoire. Aucune conclusion antérieure n'a été reprise sans réexécution.
> **Périmètre technique :** code applicatif en lecture seule, SQLite conservée, PostgreSQL hors
> périmètre, aucune modification du code, des dépendances ni des données métier.

---

## 1. Verdict indépendant

> ## 🔴 GRADE S REJETÉ
>
> **Motif : présence de conditions éliminatoires confirmées.** Quatre anomalies **P1** ouvertes ont
> été établies par des tests reproductibles, dont **deux atteintes démontrées à l'intégrité
> financière** et **une divulgation effective de données confidentielles (C3) et de données
> personnelles RH**. La grille d'acceptation interne (`audit/09`) exige *« aucune anomalie P0/P1
> ouverte »*, *« aucun risque avéré de corruption financière »* et *« aucun contrôle RBAC critique
> contournable »* : ces trois conditions sont **infirmées**.
>
> **Score indépendant recalculé : 72,3 / 100** (barème et pondérations d'origine conservés),
> soit un écart de **−23,0 points** avec les 95,3 déclarés.

**Ce verdict ne signifie pas que FlowNRG ERP est un logiciel défaillant.** Le socle technique est
réel et de bonne qualité : 0 erreur TypeScript, 191 tests verts, 10 tests E2E verts, build de
production réussi, fondations de sécurité sérieuses (scrypt, empreinte de jeton, CSP par nonce,
durcissement des téléversements). Le rejet porte sur **des défauts précis, localisés et corrigeables**
— et sur un **niveau de preuve surévalué** par l'audit initial.

## 2. Les cinq conclusions qui fondent le verdict

### 2.1 Le plafond anti trop-perçu n'est pas une invariante (P1 — CA-01)

L'audit initial déclare ce contrôle *« Conforme vérifié »*. Le contre-audit l'a **contourné en
laboratoire** : sur une base jetable, une facture de **100 000 F CFA** a enregistré
**400 000 F CFA d'encaissements** (trop-perçu de 300 000 F CFA), sans erreur ni alerte.

Cause : `encaisserFacture` lit le déjà-réglé **hors** transaction puis écrit **dans** la transaction
(`src/app/(app)/finances/actions.ts:163-168` puis `:175`). Le contrôle est donc consultatif, non
atomique. Le même schéma existe côté fournisseur (`achats/actions.ts:390-396`), où l'enjeu est une
**sortie de trésorerie**. Mesure complémentaire : le client Prisma unique de l'application exécute
bien les requêtes **en parallèle** (ratio mesuré 0,97× sur 4 requêtes concurrentes), la concurrence
requise est donc réelle et non théorique.

### 2.2 Les avoirs cumulés ne sont plafonnés par rien (P1 — CA-02)

Défaut **déterministe, sans aucune concurrence** : une facture de 100 000 F CFA **déjà intégralement
encaissée** a accepté **trois avoirs de 100 000 F CFA chacun**. Total imputé : 400 000 F CFA sur une
facture de 100 000. Le statut est resté **`PAYEE`** et le reste à payer affiché **0** : l'anomalie est
**invisible dans l'interface**. Le seul contrôle (`commercial/actions.ts:502`) compare le montant de
l'avoir au total **brut** de la facture, sans jamais sommer les avoirs ni les encaissements déjà
imputés.

### 2.3 Le cloisonnement documentaire ne couvre pas les listes ni les exports (P1 — CA-03)

Test négatif conduit **en HTTP réel** avec un profil ne portant que `document.lire` :

| Appel | Résultat | Attendu |
|---|---|---|
| `GET /api/documents/<id>` — pièce de dossier RH | **403** | 403 ✅ |
| `GET /api/documents/<id>` — document C3 | **403** | 403 ✅ |
| `GET /documents` (liste) | **200 — intitulé RH, nom du salarié et intitulé C3 visibles** | filtré ❌ |
| `GET /api/export/documents` | **200 — 2 lignes sensibles exportées en CSV** | filtré ❌ |

Ligne réellement exportée :
`Contrat de travail + sanction disciplinaire;Contrat;C2 — Confidentiel;10 o;;;;Fatou Ndiaye;30/11/2026`

Le contrôle objet (AUD-004) a été posé sur le **service du fichier** uniquement ; la liste et l'export
réutilisent `requeteDocuments()` (`src/lib/exports/requetes.ts:332-349`), qui n'applique **aucun**
filtre de confidentialité ni de rattachement RH.

### 2.4 Les preuves de test ne traversent pas le code audité (P2 — CA-06)

Constat central du contre-audit sur la méthodologie : **aucun des 191 tests n'exécute une seule
server action**. Une seule des quatre routes API est testée.

- Les tests d'intégration **réimplémentent** la logique des actions au lieu de l'appeler — leur propre
  docstring l'énonce : *« on reproduit exactement la logique des server actions »*
  (`tests/integration/chaine-commerciale.test.ts:15`). Les 98 gardes `exigerPermissionAction`, les
  contrôles de séparation des tâches et les plafonds financiers réels ne sont donc jamais exercés.
- Le test de « câblage » de la séparation des tâches lit le fichier source et vérifie qu'il
  **contient la chaîne de caractères** `controleSeparationDesTaches(` (`tests/autorisation.test.ts:196-210`).
  Il resterait vert si le résultat de l'appel était ignoré.
- Le test « cycle de maintenance » de la couverture par module exécute trois `prisma.update` bruts
  et vérifie la dernière valeur (`tests/integration/couverture-modules.test.ts:60-70`) : il resterait
  vert si l'action `validerMaintenance` était supprimée.
- Les 10 tests E2E ne couvrent **aucun workflow métier** (aucune création de devis, émission de
  facture ou encaissement) : uniquement connexion, navigation et refus d'accès.

C'est précisément ce que les deux P1 financiers révèlent : les défauts se trouvent **dans le code que
les tests ne traversent pas**.

### 2.5 La couverture des contrôles déclarés « passants » est trop étroite (P2 — CA-07)

En rejouant **le même contrôle axe-core** (tags `wcag2a/2aa/21a/21aa`, impacts *serious*+*critical*)
sur **25 pages** au lieu des 3 pages scannées par l'audit initial : **4 violations *serious* sur
3 pages**. Exemple mesuré sur `/projets/nouveau` : contraste **3,43:1** (#0795c4 sur #ffffff) pour un
minimum de 4,5:1 (WCAG 1.4.3 AA), et lien non distinguable autrement que par la couleur (WCAG 1.4.1 A).
La remédiation de contraste (AUD-012) est **incomplète** sur le jeton `--accent` des pages de
formulaire. La conclusion « audit WCAG 2.1 AA passant » n'est vraie que des 3 pages contrôlées.

## 3. Ce que le contre-audit confirme

L'exercice est contradictoire, pas démolisseur. Les éléments suivants sont **confirmés par
réexécution indépendante** :

| Déclaration initiale | Vérification | Résultat |
|---|---|---|
| 0 erreur TypeScript | `npx tsc --noEmit` | **Confirmée** (0 ligne de sortie, exit 0) |
| 191 tests unitaires et d'intégration verts | `npx vitest run` | **Confirmée** (18 fichiers, 191/191, 0 ignoré) |
| 10 tests E2E verts | `npx playwright test` | **Confirmée** (10/10, 29,4 s) |
| 12 vulnérabilités résiduelles | `npm audit` | **Confirmée** (12 : 2 critiques, 6 hautes, 4 modérées) |
| Aucune vulnérabilité atteignable au runtime | analyse de chargement | **Confirmée** — aucun des paquets vulnérables n'est chargé par `@prisma/client` ; 0 occurrence de `postcss` dans `.next/server` |
| p95 < 10 ms à 5 000 pièces | banc rejoué + requêtes plus réalistes | **Confirmée** (4,0–6,7 ms, jointures et page profonde incluses) |
| Numérotation transactionnelle sans trou | code + test rejoué | **Confirmée** |
| Aucune suppression physique de pièce de vente | `grep` exhaustif | **Confirmée** — aucun `pieceVente.delete` dans `src/` |
| 4/4 routes API gardées (session + permission + module) | inspection + HTTP | **Confirmée** |
| En-têtes de sécurité et CSP par nonce | `curl -D -` | **Confirmée** |

**Le comportement `SetNull` des mouvements financiers n'est pas exploitable par l'application** :
aucun chemin applicatif ne supprime physiquement une facture, et l'encaissement dénormalise le numéro
de facture dans son libellé (`Encaissement facture FAC-2026-0001`), ce qui conserve une piste d'audit
même en cas de suppression hors application. Ce point, central dans le mandat, est donc une
**réserve de conception acceptable sous condition** et non un risque majeur — contrairement aux deux
défauts de plafonnement décrits plus haut, qui, eux, étaient déclarés conformes.

## 4. Risques principaux, par ordre d'impact métier

| # | Risque | Sévérité | Impact métier |
|---|---|:---:|---|
| CA-01 | Trop-perçu client et sur-paiement fournisseur enregistrables | **P1** | Trésorerie et comptes clients/fournisseurs faux ; sortie de fonds indue possible |
| CA-02 | Avoirs cumulés supérieurs à la facture, statut `PAYEE` conservé | **P1** | Chiffre d'affaires et créances faussés, anomalie invisible |
| CA-03 | Divulgation des métadonnées C3 et des dossiers RH nominatifs | **P1** | Confidentialité, protection des données personnelles |
| CA-04 | Suppression définitive d'un document sans protection des justificatifs | **P1** | Perte irréversible de pièce probante |
| CA-05 | 9 actions sensibles ne vérifient pas l'accessibilité du module | **P2** | Désactivation de module contournable ; refus non tracés |
| CA-06 | Les tests ne traversent pas le code applicatif | **P2** | Les régressions sur les actions réelles ne sont pas détectées |
| CA-08 | Garde CI « 0 vuln high/critical runtime » non bloquante **et en échec** | **P2** | Fausse assurance ; la commande sort en code 1 |

Registre complet : `02_EVIDENCE_VERIFICATION.md` et `07_CORRECTIVE_ACTION_PLAN.md`.

## 5. Conditions de réexamen du Grade S

Le Grade S pourra être réexaminé lorsque, cumulativement :

1. les quatre P1 (CA-01 à CA-04) seront corrigées **et** couvertes par des tests qui **appellent le
   code applicatif réel** (et non une réimplémentation) ;
2. au moins un test par action financière sensible exécutera la server action elle-même ;
3. l'audit d'accessibilité couvrira un échantillon représentatif (≥ 20 pages) sans violation
   *serious*/*critical* ;
4. la garde `npm audit --omit=dev --audit-level=high` sera **bloquante** en CI, ou l'écart sera
   formellement accepté et documenté ;
5. le dépôt sera versionné afin que la CI s'exécute réellement.

Le détail de l'effort est chiffré dans `07_CORRECTIVE_ACTION_PLAN.md` ; la projection de score après
correction y est de **≈ 88–91/100**, ce qui situerait le produit en **Grade A solide** — l'atteinte
de 95 exigeant en outre un renforcement réel des preuves de test, non une simple correction de code.

## 6. Nature et limites de cette opinion

- Audit **réalisé par une IA**, en lecture seule sur le code, avec exécutions non destructives et
  tests menés exclusivement sur des bases SQLite jetables. Aucune donnée métier n'a été touchée,
  aucun fichier applicatif modifié, aucune dépendance ajoutée ou changée.
- Les rapports d'audit précédents (`audit/00` à `audit/10`) sont **intégralement préservés**.
- **Aucune signature humaine n'est apposée.** Ce document ne constitue ni une certification ISO ni une
  attestation réglementaire. Le Grade S est une classification interne de qualité logicielle.
- Validations indépendantes restant nécessaires : revue humaine de ce contre-audit, **conformité
  fiscale SYSCOHADA par un expert-comptable**, et test d'intrusion applicatif par un tiers.
- Couverture du contre-audit : **ciblée par les risques**, estimée à ~60 % du périmètre applicatif.
  Les domaines les moins couverts (conformité fonctionnelle module par module, UI exhaustive) sont
  signalés avec un niveau de confiance **Moyen** dans `06_INDEPENDENT_SCORECARD.md`.

---

| Document | Contenu |
|---|---|
| `02_EVIDENCE_VERIFICATION.md` | Déclarations initiales → preuves retrouvées → contrôles rejoués |
| `03_SECURITY_DEPENDENCY_REVIEW.md` | Les 12 vulnérabilités une par une, RBAC, exposition des API |
| `04_FINANCIAL_INTEGRITY_REVIEW.md` | Conservation, atomicité, traçabilité, résultats des simulations |
| `05_TEST_COVERAGE_REVIEW.md` | Qualité et reproductibilité des tests, couverture réellement démontrée |
| `06_INDEPENDENT_SCORECARD.md` | Score recalculé domaine par domaine, écarts justifiés |
| `07_CORRECTIVE_ACTION_PLAN.md` | Plan d'action P0→P3, effort, critères d'acceptation |
| `08_FINAL_AUDIT_OPINION.md` | Opinion finale, niveau de confiance, décision motivée |
