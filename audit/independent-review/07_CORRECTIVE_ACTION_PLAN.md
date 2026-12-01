# 07 — Plan d'action corrective

> Strictement limité aux **écarts réellement constatés** par ce contre-audit. Aucune action n'est
> proposée sur la base d'une bonne pratique générale, d'une préférence de style ou d'une hypothèse.
> **Aucune action ne porte sur une migration de base de données : SQLite est conservée, PostgreSQL
> reste hors périmètre.** Aucune correction n'a été appliquée par le contre-audit.
>
> Effort exprimé en journées-personne de développement, hors revue. Le risque indiqué est celui de
> **la correction elle-même** (risque de régression).

---

## 1. Registre consolidé des constats

| Réf. | Constat | Sév. | Effort | Risque corr. | Impact Grade S |
|---|---|:---:|:---:|:---:|---|
| **CA-01** | Plafond anti trop-perçu non atomique (client **et** fournisseur) | **P1** | 1,5 j | Moyen | **Éliminatoire** (cond. 3) |
| **CA-02** | Avoirs cumulés non plafonnés, dépassement invisible | **P1** | 1,0 j | Faible | **Éliminatoire** (cond. 3) |
| **CA-03** | Métadonnées C3 et dossiers RH exposées en liste et en export | **P1** | 1,0 j | Faible | **Éliminatoire** (cond. 4) |
| **CA-04** | Suppression définitive d'un document sans protection des justificatifs | **P1** | 0,5 j | Faible | **Éliminatoire** (cond. 1) |
| **CA-05** | 9 actions sensibles sans vérification du module ; refus silencieux non tracés | **P2** | 1,0 j | Faible | Cond. 4 |
| **CA-06** | Les tests n'exercent aucun point d'entrée applicatif | **P2** | 5,0 j | Faible | Cond. 6 et 7 |
| **CA-07** | Audit d'accessibilité limité à 3 pages ; 4 violations *serious* sur 25 | **P2** | 0,5 j | Faible | Domaine 7 |
| **CA-08** | Garde CI « 0 vuln runtime » non bloquante et en échec ; CI jamais exécutée | **P2** | 0,5 j | Faible | Cond. 2, domaine 9 |
| **CA-09** | Test de concurrence sous `connection_limit=1`, non représentatif | **P2** | 0,25 j | Faible | Cond. 3 et 6 |
| **CA-10** | Banc de performance : mesure « Rentabilité » sur un filtre vide | **P3** | 0,1 j | Nul | Domaine 8 |
| **CA-11** | Lien de recherche équipement vers `/équipements/[id]` → 404 | **P3** | 0,1 j | Nul | Domaine 4 |
| **CA-12** | `Depense.justificatif` au schéma, jamais implémenté | **P3** | 0,5 j | Faible | Domaine 4 |
| **CA-13** | Accès module *fail-open* pour un utilisateur sans rôle | **P3** | 0,1 j | Faible | Domaine 2 |
| **CA-14** | Grille d'acceptation `audit/09` auto-contradictoire (2 cases non cochées) | **P3** | 0,25 j | Nul | Gouvernance |
| **CA-15** | Exemption super-administrateur de la séparation des tâches non signalée | **P3** | 0,1 j | Nul | Domaine 2 |
| **CA-16** | CSP non appliquée à `/api`, qui sert des fichiers téléversés en `inline` | **P3** | 0,25 j | Faible | Domaine 2 |
| **CA-17** | Signature `heic` fondée sur `ftyp`, partagée avec MP4/MOV | **P3** | 0,1 j | Nul | Domaine 2 |
| | **Total** | | **≈ 13,3 j** | | |

**Aucune anomalie P0 n'a été identifiée.** Aucune corruption de données existantes, aucune
compromission effective, aucune défaillance systémique n'a été constatée.

---

## 2. Actions P1 — prérequis absolus à tout réexamen du Grade S

### CA-01 — Rendre le plafond de règlement atomique

**Fichiers :** `src/app/(app)/finances/actions.ts` (`encaisserFacture`, lignes 163-181) ·
`src/app/(app)/achats/actions.ts` (`payerFactureAchat`, lignes 390-416) ·
`src/lib/reglement.ts` · `src/lib/paiement-achat.ts`

**Correction demandée**
1. Déplacer la lecture du déjà-réglé **et** le contrôle de plafond **à l'intérieur** de la
   `$transaction`, en recalculant le reste dû juste avant l'écriture du mouvement.
2. En cas de dépassement constaté dans la transaction, lever une erreur métier pour provoquer le
   rollback, au lieu de renvoyer une erreur de champ avant transaction.
3. Ajouter un garde-fou final dans `recalculerReglementFacture` et
   `recalculerPaiementFacture` : rejeter l'opération si `totalRegle > facture.totalTTC + 1`.
4. Appliquer la correction **symétriquement** au côté fournisseur — l'enjeu y est un décaissement.

**Ce qu'il ne faut pas faire :** se reposer sur la désactivation du bouton côté interface. La
doctrine du projet (`audit/05` §B) récuse elle-même cette protection.

**Critère d'acceptation**
- 4 appels parallèles de la server action réelle sur une facture soldée → **1 succès, 3 refus** ;
- invariante `Σ mouvements(ENTREE, non annulés) ≤ totalTTC + 1` vérifiée après chaque opération ;
- idem pour `payerFactureAchat` côté `SORTIE`.

**Test de validation** — doit **échouer sur le code actuel** :
```
test d'intégration : encaisserFacture × 4 en parallèle sur facture de 100 000 déjà à 0 encaissé
  → attendu : total encaissé = 100 000 (et non 400 000)
```

### CA-02 — Plafonner les avoirs sur le reste imputable

**Fichiers :** `src/app/(app)/commercial/actions.ts` (`creerAvoir`, lignes 500-503) ·
`src/lib/ventes.ts` (`peutCreerAvoir` 224-226, `statutReglement` 185-200) · `src/lib/reglement.ts`

**Correction demandée**
1. Remplacer le plafond `montantTTC > facture.totalTTC` par un plafond sur le **reste imputable** :
   `montantTTC ≤ facture.totalTTC − montantRegleFacture(facture.id)`, **calculé dans la
   transaction** (même exigence d'atomicité que CA-01).
2. Statuer explicitement sur l'avoir d'une facture `PAYEE` : soit l'interdire, soit l'autoriser
   uniquement en remboursement avec un mouvement de sortie associé — décision métier à arbitrer et à
   documenter.
3. Rendre toute sur-imputation **visible** : ne plus borner silencieusement le reste à 0. Afficher un
   indicateur « sur-imputation » sur la fiche facture lorsque `totalRegle > totalTTC`.
4. Ajouter le garde-fou de cohérence de CA-01 §3 (il couvre les deux défauts).

**Critère d'acceptation**
- 2ᵉ avoir total sur une facture déjà soldée → **refusé** ;
- `Σ avoirs(non annulés) + Σ encaissements ≤ totalTTC + 1` à tout instant ;
- le chiffre d'affaires d'un projet ne peut pas devenir négatif du fait d'avoirs excédentaires.

**Test de validation** — doit **échouer sur le code actuel** :
```
test d'intégration : creerAvoir(mode TOTAL) appelé 2 fois sur une facture de 100 000 encaissée
  → attendu : 1 succès, 1 refus ; total imputé = 100 000 (et non 400 000)
```

### CA-03 — Étendre le cloisonnement documentaire aux listes et aux exports

**Fichiers :** `src/lib/exports/requetes.ts` (`requeteDocuments`, lignes 332-349) ·
`src/app/(app)/documents/page.tsx:46` · `src/lib/exports/registre.ts:502-535`

**Correction demandée**
1. Faire dépendre `requeteDocuments` de la **session** et y injecter les mêmes règles que
   `/api/documents/[id]` :
   - exclure `confidentialite: "C3"` sauf `document.administrer` ou super administrateur ;
   - exclure `collaborateurId: { not: null }` sauf `peutLireDossierRh(session)`.
2. Appliquer le filtre aux **trois** points de consommation : page de liste, `count` de pagination,
   et descripteur d'export.
3. Retirer la colonne « Collaborateur » de l'export pour les profils sans droit RH, ou neutraliser sa
   valeur.
4. Tracer l'export de documents comme un accès à données sensibles, au même titre que les
   consultations C2/C3.

**Critère d'acceptation** — rejouer le test négatif HTTP de `03` §B.3 avec un profil
`document.lire` seul :
- `GET /documents` → **aucune** occurrence des intitulés C3 ni des pièces RH, et aucun nom de salarié ;
- `GET /api/export/documents` → **0 ligne sensible** ;
- `GET /documents?confidentialite=C3` → liste vide ;
- un profil portant `dossier_rh.lire` voit bien les pièces RH (non-régression) ;
- un profil portant `document.administrer` voit bien les C3 (non-régression).

### CA-04 — Protéger les pièces justificatives de la suppression définitive

**Fichier :** `src/app/(app)/documents/actions.ts` (`supprimerDocument`, lignes 114-137)

**Correction demandée** — l'une des deux options, au choix du métier :
- **Option A (recommandée)** : retirer la suppression définitive de l'interface. L'archivage suffit ;
  la purge devient une opération d'administration hors application, documentée au runbook.
- **Option B** : conserver la suppression mais la refuser lorsque le document est rattaché à un
  projet, un tiers ou un collaborateur portant une opération validée (facture émise, facture
  fournisseur payée, PV signé, incident clos), et la réserver au super administrateur avec double
  confirmation.

Dans les deux cas : rendre atomique la paire (suppression de la ligne, suppression du fichier) pour
éviter les fichiers orphelins sur disque.

**Critère d'acceptation**
- suppression définitive d'un document rattaché à un projet disposant d'une facture émise → **refus** ;
- aucun fichier détruit lorsque la suppression est refusée ;
- le journal d'audit conserve la trace de la tentative.

---

## 3. Actions P2

### CA-05 — Rétablir le double verrou sur les 9 actions concernées

**Fichiers :** `projets/operations-actions.ts:92,115,266,352` · `qhse/actions.ts:113,159` ·
`rh/actions.ts:106,152` · `commercial/actions.ts:569-581`

Remplacer chaque contrôle manuel `lireSession()` + `permissions.has()` par
`exigerPermissionAction("<permission>")` dans un `try/catch` renvoyant `ErreurAutorisation`.
Convertir les signatures `Promise<void>` en `Promise<EtatAction>` afin que le refus soit **visible**
pour l'utilisateur, et tracer les refus (`ACCES_REFUSE`) au journal d'audit — y compris dans
`exigerPermissionAction` lui-même, pour couvrir les ~98 gardes existantes.

**Critère d'acceptation :** avec le module `qhse` restreint pour le rôle de l'utilisateur, l'appel
direct de `changerStatutRisque` est **refusé** et le refus est **journalisé**. `grep -c
'lireSession()' src/app/**/actions*.ts` ne retourne plus d'occurrence hors `actions-auth.ts`.

### CA-06 — Faire exécuter le code applicatif par les tests

C'est l'action structurante du plan : sans elle, les corrections P1 ne sont pas garanties contre la
régression.

1. **Harnais de server actions** (2 j) — utilitaire de test injectant une session factice et
   permettant d'appeler les actions réelles ; neutraliser `revalidatePath`/`redirect` comme
   `server-only` l'est déjà dans `vitest.config.ts`.
2. **Un test par action financière sensible** (1,5 j) — `encaisserFacture`, `payerFactureAchat`,
   `creerAvoir`, `annulerPiece`, `facturerCommande`, `facturerDevisDirect`, `approuverDemandeAchat` :
   cas nominal, cas refusé par permission, cas refusé par module, cas limite de plafond.
3. **E2E métier** (1 j) — au moins un parcours complet par l'interface : devis → commande → facture →
   encaissement, avec vérification des montants affichés.
4. **Remplacer les trois tests non probants** (0,5 j) — le test de câblage par recherche de chaîne
   (`autorisation.test.ts:196-210`), l'`it.each` dupliqué (`:161-169`), le « cycle de maintenance »
   en `prisma.update` bruts (`couverture-modules.test.ts:60-70`).

**Critère d'acceptation :** `grep -rn "from \"@/app" tests/` retourne au moins une entrée par fichier
d'actions financières ; les tests de CA-01 et CA-02 échouent avant correction et passent après.

### CA-07 — Compléter la remédiation de contraste et élargir l'audit a11y

Corriger le jeton `--accent` utilisé dans les textes d'aide des formulaires : contraste mesuré
**3,43:1** sur fond blanc (#0795c4) pour **4,5:1** requis (WCAG 1.4.3 AA), et ajouter un soulignement
permanent aux liens en texte courant (WCAG 1.4.1 A). Pages concernées constatées :
`/commercial/devis/nouveau`, `/achats/demandes/nouvelle`, `/projets/nouveau`.

Étendre ensuite `tests/e2e/accessibilite.spec.ts` de 3 à **au moins 20 pages** représentatives
(listes, formulaires, administration, rapports) — la liste utilisée par le contre-audit est reproduite
en §2.7 de `02_EVIDENCE_VERIFICATION.md`. Ajouter au moins un test de navigation clavier et un test
de restitution des messages d'erreur de formulaire.

**Critère d'acceptation :** 0 violation *serious*/*critical* sur l'échantillon élargi.

### CA-08 — Rendre la garde de sécurité effective

1. Retirer `continue-on-error: true` de l'étape d'audit des dépendances
   (`.github/workflows/ci.yml:38-41`) **ou** renommer l'étape pour qu'elle n'affirme plus un résultat
   qu'elle ne vérifie pas.
2. La commande sortant actuellement en code 1, choisir explicitement : soit appliquer les `overrides`
   npm nécessaires (`postcss@^8.5.23` sous `next`), soit **documenter l'écart accepté** avec la
   justification d'atteignabilité établie en `03` §A.2-A.3. La seconde voie est recommandée : aucune
   des 12 vulnérabilités n'est atteignable, et les correctifs sont des changements majeurs.
3. **Versionner le dépôt en git** pour que la CI s'exécute réellement. Tant que ce n'est pas fait,
   retirer des rapports toute mention de preuve « orchestrée en CI ».

**Critère d'acceptation :** une exécution CI réelle, verte, consultable, avec une étape d'audit soit
bloquante soit explicitement documentée comme informative.

### CA-09 — Aligner les conditions du test de concurrence sur la réalité

Retirer `connection_limit=1` de `URL_BASE_TEST_RUNTIME` (`tests/integration/chemin-base.ts:24`) pour
les tests de concurrence, afin qu'ils s'exécutent dans la configuration **réelle** de l'application
(pool parallèle mesuré à 0,97× sur 4 requêtes). Conserver `busy_timeout` et WAL. Ajouter un test de
concurrence **sur le plafond de règlement**, qui n'existe pas aujourd'hui.

**Critère d'acceptation :** le test de concurrence reste vert sans `connection_limit=1`, et le
nouveau test de plafond concurrent échoue avant la correction CA-01.

---

## 4. Actions P3

| Réf. | Action | Fichier |
|---|---|---|
| CA-10 | Corriger le filtre du banc : résoudre l'`id` du projet de code `PRJ-B-10` au lieu de filtrer `projetId: "PRJ-B-10"` (0 ligne au lieu de 25). Ajouter une mesure au niveau HTTP. | `scripts/benchmark.ts:64-66` |
| CA-11 | Corriger le lien de recherche : `/équipements/${e.id}` → `/equipements/${e.id}` (route réelle sans accent, actuellement 404). | `src/app/api/recherche/route.ts:148` |
| CA-12 | Implémenter le téléversement du justificatif de dépense, ou retirer le champ `justificatif` du schéma. Aujourd'hui déclaré mais jamais utilisé : aucune dépense ne peut porter de pièce probante. | `prisma/schema.prisma:827` |
| CA-13 | Fermer le défaut *fail-open* : un utilisateur sans rôle ne doit accéder qu'aux modules `noyau`. | `src/lib/session.ts:107` |
| CA-14 | Rendre `audit/09` cohérent : soit cocher les deux cases restantes avec leurs preuves, soit retirer la mention « 0 condition éliminatoire ». Le document énonce lui-même que toute case non cochée interdit le Grade S. | `audit/09_GRADE_S_ACCEPTANCE.md` |
| CA-15 | Mentionner l'exemption super-administrateur de la séparation des tâches dans la synthèse sécurité, et évaluer son opportunité en contexte PME. | `audit/05` §C ; `src/lib/autorisation.ts:146-152` |
| CA-16 | Étendre la CSP aux réponses `/api` servant des fichiers téléversés, ou forcer `Content-Disposition: attachment` pour les PDF. | `src/middleware.ts:49` |
| CA-17 | Renforcer la signature `heic` au-delà de `ftyp` (marque de format à l'offset 8). | `src/lib/stockage.ts:60` |

---

## 5. Séquencement recommandé

| Vague | Contenu | Effort | Objectif |
|---|---|:---:|---|
| **V1 — Intégrité financière** | CA-01, CA-02, CA-04, CA-09 | **3,25 j** | Lever la condition éliminatoire n° 3 |
| **V2 — Cloisonnement et RBAC** | CA-03, CA-05, CA-13 | **2,1 j** | Lever la condition éliminatoire n° 4 |
| **V3 — Niveau de preuve** | CA-06, CA-07 | **5,5 j** | Lever les conditions n° 6 et 7 ; sécuriser V1 et V2 contre la régression |
| **V4 — Gouvernance et finitions** | CA-08, CA-10 à CA-12, CA-14 à CA-17 | **2,45 j** | Cohérence des déclarations ; défauts résiduels |
| | **Total** | **≈ 13,3 j** | |

**V1 et V2 avant V3 ?** Non : les corrections de V1 et V2 doivent être **livrées avec leurs tests**,
sans quoi rien ne garantit leur non-régression. Le harnais de CA-06 (§3, point 1) est donc un
prérequis technique des tests de validation de V1 et V2, et devrait être réalisé en premier, en
parallèle de l'analyse de V1.

**Impact attendu sur le Grade S**

| Après… | Score projeté | Grade | Conditions éliminatoires |
|---|---:|---|---|
| État actuel (contre-audit) | **72,3** | **S rejeté** | 4 non levées |
| V1 | ≈ 78 | B/A | cond. 3 levée ; 1 P1 restante (CA-03) |
| V1 + V2 | ≈ 83 | A | **0 P1** ; cond. 1, 3, 4 levées |
| V1 + V2 + V3 | ≈ 88 | A solide | cond. 6 et 7 établies |
| V1 → V4 | **≈ 89–91** | **A solide** | toutes levées, preuves alignées |

**Le Grade S (≥ 95) n'est pas atteint par ce plan**, et c'est volontaire : le plan ne couvre que les
écarts constatés. Franchir 95 exigerait en plus une couverture de code mesurée, un E2E métier
exhaustif écran par écran, une matrice exigences → tests, et la validation SYSCOHADA par un
expert-comptable — travaux de **démonstration**, hors du périmètre d'une correction d'anomalies.

---

## 6. Ce qu'il ne faut pas faire

| À éviter | Pourquoi |
|---|---|
| `npm audit fix --force` | Impose vitest 5, Next 16 et Prisma 7 — trois changements majeurs — pour corriger **zéro** vulnérabilité atteignable. Risque de régression très supérieur au risque traité. |
| Migrer vers PostgreSQL pour « régler » la concurrence | **Hors périmètre** et inefficace : CA-01 et CA-02 sont des défauts de **logique applicative**, pas du moteur. CA-02 ne requiert aucune concurrence. Ils se reproduiraient à l'identique sur PostgreSQL. |
| Ajouter un verrou applicatif en mémoire | Non fiable au-delà d'un processus et inutile : la transaction SQLite suffit si le contrôle y est placé. |
| Se contenter de désactiver les boutons côté interface | La doctrine du projet elle-même récuse cette protection (`audit/05` §B). |
| Augmenter le nombre de tests sans changer leur nature | Les 191 tests actuels n'ont pas vu les 4 P1. Ajouter des tests unitaires de logique pure ne changerait rien. |
