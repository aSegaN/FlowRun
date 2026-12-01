# 02 — Vérification des preuves

> Chaque déclaration de l'audit initial est reprise, confrontée à la preuve invoquée, puis
> **rejouée**. Qualification employée, conformément au mandat :
> **FV** fait vérifié · **DC** déclaration confirmée · **DPC** déclaration partiellement confirmée ·
> **DI** déclaration infirmée · **NC** contrôle non conclu faute de preuves ·
> **RRA** risque résiduel accepté sous condition.
>
> Toutes les commandes ci-dessous ont été exécutées depuis la racine du projet, en lecture seule ou
> sur base SQLite jetable. Environnement : macOS (Darwin 25.5.0), Node, 14 cœurs, SQLite.

---

## 1. Tableau de synthèse

| # | Déclaration initiale (source) | Contrôle rejoué | Résultat | Qualif. |
|---|---|---|---|:---:|
| D1 | « 191 tests unitaires et d'intégration réussis » (`07`) | `npx vitest run` | 18 fichiers, **191/191 verts**, 0 `skip`/`todo`, 470 assertions | **DC** |
| D2 | « 10 tests E2E réussis » (`07`) | `npx playwright test` | **10/10 verts** en 29,4 s (dont 1 projet `setup`) | **DC** |
| D3 | « 0 erreur TypeScript » (`07`) | `npx tsc --noEmit` | exit 0, **0 ligne de sortie** | **FV** |
| D4 | « Build de production réussi » (`07`) | `.next/` présent et peuplé ; chaîne `prisma generate && next build` | artefacts de build présents ; **non rejoué intégralement** (hors nécessité, non destructif requis) | **NC** |
| D5 | « 12 vulnérabilités résiduelles » (`02`, `07`) | `npm audit` | **12** exactement : 2 critiques, 6 hautes, 4 modérées | **DC** |
| D6 | « 0 vulnérabilité *runtime* ; restes = outillage dev/build » (`02`, `07`, `09` cond. 2) | `npm audit --omit=dev` + analyse de chargement | **6 vulnérabilités dans l'arbre de production** (5 hautes, 1 modérée) ; mais **aucune atteignable** à l'exécution | **DPC** |
| D7 | « 11 anomalies P0/P1 résolues, 0 ouverte » (`02`) | relecture du registre + contre-tests | les 11 AUD sont effectivement traitées ; **4 nouvelles P1** ouvertes par le contre-audit | **DPC** |
| D8 | « Couverture d'audit ~95 % » (`02`) | reconstitution de la méthode | aucune méthode de calcul documentée ; les preuves ne traversent pas le code applicatif | **NC** |
| D9 | « Plafond anti trop-perçu — Conforme vérifié » (`05` §F, `09` cond. 3) | simulation de concurrence sur base jetable | **contourné** : 400 000 encaissés sur une facture de 100 000 | **DI** |
| D10 | « Double facturation / annulation — Conforme vérifié » (`05` §F) | simulation séquentielle d'avoirs | **contourné** : 3 avoirs de 100 000 sur une facture de 100 000 | **DI** |
| D11 | « Documents : `document.lire` + C3 réservé à `document.administrer` — Conforme vérifié » (`05` §B) | test négatif HTTP, profil `document.lire` seul | fichier **403 ✅** ; liste et export **200 avec fuite** | **DI** |
| D12 | « Double verrou obligatoire (module **et** permission) » (`05` §B, `autorisation.ts:9-12`) | inventaire des actions exportées | **9 actions** vérifient la permission seule, pas le module | **DI** |
| D13 | « 98 appels `exigerPermissionAction`, 18/18 fichiers d'actions gardés » (`05` §B) | `grep` par fichier | nombre confirmé, mais **couverture par action** incomplète (cf. D12) | **DPC** |
| D14 | « Routes API gardées ; la recherche filtre par permission » (`05` §B) | inspection des 4 routes + HTTP | **4/4** vérifient session + permission + module ; recherche filtrée famille par famille | **FV** |
| D15 | « Aucune suppression de pièce ; annulation par statut » (`commercial/actions.ts:564`) | `grep -rn '\.delete('` sur `src/` | **aucun** `pieceVente.delete` ni `pieceAchat.delete` | **FV** |
| D16 | « `SetNull` peut laisser des références orphelines — par conception, à documenter » (`05` §F) | schéma + chemins applicatifs + libellés | non atteignable par l'application ; numéro de facture dénormalisé dans le libellé du mouvement | **RRA** |
| D17 | « Séparation des tâches branchée sur l'émission de facture » (`02`, `autorisation.ts:128-132`) | lecture des 5 points d'appel | **FV** — `facturerCommande:372`, `facturerDevisDirect:439`, `achats:132`, `maintenance:158` | **FV** |
| D18 | « Concurrence : 40 numérotations parallèles sans doublon ni trou » (`09`) | test rejoué + analyse des conditions | test vert, mais exécuté sous `connection_limit=1` alors que l'application n'impose **aucune** limite (pool > 1 mesuré) | **DPC** |
| D19 | « Atomicité : échec en milieu de transaction → aucun écrit partiel » (`09`) | `integrite.test.ts` rejoué | vert et pertinent | **FV** |
| D20 | « Audit WCAG 2.1 AA passant, 0 violation serious/critical » (`02`, `07`) | même contrôle axe-core étendu de 3 à **25 pages** | **4 violations *serious*** sur 3 pages | **DI** |
| D21 | « Banc perf : p95 < 10 ms à 5 000 pièces » (`07`) | banc rejoué + requêtes plus réalistes | **confirmé** (4,0–6,7 ms) ; 1 des 4 mesures porte sur un ensemble vide | **DC** |
| D22 | « CI : typage → vitest → audit → E2E, prête à s'activer » (`07`) | lecture du workflow + état du dépôt | le fichier existe ; **le projet n'est pas un dépôt git** → la CI n'a jamais tourné ; la garde sécurité est `continue-on-error: true` | **DPC** |
| D23 | « 7 conditions éliminatoires levées, 0 restante » (`09`) | relecture de `09` | la grille de `09` comporte **2 cases non cochées**, alors que `09` énonce *« toute case non cochée interdit le Grade S »* | **DI** |
| D24 | « Hachage scrypt, empreinte de jeton, anti-bruteforce, politique de mot de passe » (`05` §A) | lecture de `mdp.ts`, `session.ts`, `anti-bruteforce.ts` | conforme à la description, y compris l'égalisation du temps de vérification | **FV** |
| D25 | « CSP par nonce, en-têtes de sécurité » (`05` §D) | `curl -D -` sur le serveur de test | tous les en-têtes annoncés présents ; CSP assouplie en dev comme documenté | **FV** |
| D26 | « Téléversement : allowlist 12 types, 8 Mo, nom UUID, magic bytes » (`05` §E) | lecture de `stockage.ts` | conforme ; `heic` repose sur `ftyp` (partagé avec MP4) — réserve mineure | **FV** |

---

## 2. Contrôles rejoués — journal d'exécution

### 2.1 Typage

```
npx tsc --noEmit
```
**Résultat :** exit 0, aucune sortie. **Conclusion : FV.** La déclaration « 0 erreur TypeScript » est
exacte.

### 2.2 Tests unitaires et d'intégration

```
npx vitest run --reporter=verbose
```
```
Test Files  18 passed (18)
     Tests  191 passed (191)
  Duration  4.73s
```
Contrôles complémentaires sur la **qualité** du jeu de tests :

```
grep -rnE '\.(skip|todo|only|skipIf|runIf)\b' tests/     # 0 occurrence
grep -rhoE 'expect\(' tests/*.test.ts tests/integration/*.test.ts | wc -l   # 470
grep -rn "from \"@/app" tests/                           # 1 seule : la route /api/documents
```
**Conclusion : DC** sur le nombre, **DPC** sur la portée (cf. `05_TEST_COVERAGE_REVIEW.md`).

### 2.3 Tests E2E navigateur

```
npx playwright test
```
```
Running 10 tests using 1 worker
  ✓ 1 [setup]    connexion administrateur (7.2s)
  ✓ 2-4 [chromium] acces-refuse.spec.ts  (redirection, 401 API, racine)
  ✓ 5-7 [chromium] accessibilite.spec.ts (connexion, tableau de bord, factures)
  ✓ 8-10 [chromium] navigation.spec.ts   (factures, trésorerie, 404 API admin)
  10 passed (29.4s)
```
**Conclusion : DC.** Les 10 tests existent et passent. Leur **contenu** ne couvre toutefois aucun
workflow métier (cf. `05`).

### 2.4 Dépendances

```
npm audit                                  # 12 vulnérabilités (2 critical, 6 high, 4 moderate)
npm audit --omit=dev                       # 6 vulnérabilités (5 high, 1 moderate)
npm audit --omit=dev --audit-level=high    # exit 1  ← la garde CI échouerait
```
Analyse d'atteignabilité à l'exécution :
```
node -e 'require("@prisma/client"); /* inspection de require.cache */'
  → paquets vulnérables chargés par @prisma/client : AUCUN
grep -rl "postcss" .next/server | wc -l
  → 0
```
**Conclusion : DPC.** L'arbre de production contient bien 6 avis (dont 5 hauts), mais **aucun n'est
atteignable** au runtime applicatif. La formulation « 0 vulnérabilité runtime » est exacte au sens de
l'atteignabilité, **inexacte** au sens de l'arbre de dépendances — et la commande que la CI du projet
utilise pour l'étayer **sort en code 1**. Détail : `03_SECURITY_DEPENDENCY_REVIEW.md`.

### 2.5 Intégrité financière — simulations sur base jetable

Base créée par `DATABASE_URL="file:<scratch>/contre-audit.db" npx prisma db push`, détruite ensuite.
Aucune donnée métier touchée.

**(a) Plafond anti trop-perçu — séquence de `encaisserFacture` reproduite à l'identique**
```
[V-A 4 connexions / Promise.all] encaissements=4 total=400000 TTC=100000 trop-percu=300000 -> PLAFOND CONTOURNE
[V-B lectures puis ecritures   ] encaissements=4 total=400000 TTC=100000 trop-percu=300000 -> PLAFOND CONTOURNE
   statut de la facture apres trop-percu : EMISE (aucun recalcul declenche)
```
Variante sans concurrence forcée (un seul client, `Promise.all` nu) : **plafond tenu** — la
sérialisation fortuite du pool a masqué la course. Les deux résultats sont rapportés : la course est
**réelle mais non systématique**.

**(b) Concurrence effective du client Prisma de l'application**
```
cpus = 14
1 requête : 312 ms
4 en //   : 303 ms  (ratio 0,97×)
→ le client unique exécute les requêtes EN PARALLÈLE (pool > 1 connexion)
```
Ce point est déterminant : il établit que la configuration applicative (`DATABASE_URL` sans
`connection_limit`) autorise la concurrence que le test officiel, lui, neutralise par
`connection_limit=1` (`tests/integration/chemin-base.ts:24`).

**(c) Avoirs cumulés**
```
Facture FAC-2026-0004 — TTC 100 000, statut EMISE
1. Encaissement 100 000   -> reglé=100000  statut=PAYEE
2. Avoir TOTAL 100 000 ACCEPTE -> reglé=200000 statut=PAYEE reste affiché=0
3. Avoir TOTAL 100 000 ACCEPTE -> reglé=300000 statut=PAYEE reste affiché=0
4. Avoir TOTAL 100 000 ACCEPTE -> reglé=400000 statut=PAYEE reste affiché=0
VERDICT : AVOIRS CUMULES SUPERIEURS A LA FACTURE (plafond non cumulatif)
```
**Conclusion : DI** pour (a) et (c). Détail et mécanique : `04_FINANCIAL_INTEGRITY_REVIEW.md`.

### 2.6 RBAC — test négatif en HTTP réel

Base E2E jetable, profil créé avec **un seul droit** (`document.lire`), session posée directement en
base, appels via `fetch` avec le cookie de session :

```
1) Service du fichier (contrôle objet) :
   GET /api/documents/<pièce RH C2 + collaborateur> -> 403  REFUSE (conforme)
   GET /api/documents/<document C3>                 -> 403  REFUSE (conforme)
2) Liste et export des métadonnées :
   GET /documents              -> 200   titre RH : OUI (fuite) · nom du salarié : OUI (fuite) · titre C3 : OUI (fuite)
   GET /api/export/documents   -> 200   2 lignes sensibles exportées
3) Autres routes avec le même profil :
   GET /api/export/collaborateurs -> 403 (refusé)
   GET /api/export/factures-vente -> 403 (refusé)
   GET /api/rapports/finances     -> 403 (refusé)
   GET /api/recherche?q=Nd        -> 200 (autorisé, filtré par famille — aucune fuite)
```
Le profil de test a été supprimé de la base jetable en fin d'exécution.
**Conclusion : DI** pour D11, **FV** pour D14. Détail : `03_SECURITY_DEPENDENCY_REVIEW.md`.

### 2.7 Accessibilité — même contrôle, périmètre élargi

Script indépendant reprenant `@axe-core/playwright`, les mêmes tags WCAG et le même seuil
(*serious*/*critical*), sur 25 pages représentatives (listes, formulaires, administration, rapports) :

```
Pages scannées : 25/25 · Pages en échec : 3 · Occurrences serious/critical : 4
Par règle : { color-contrast: 3, link-in-text-block: 1 }
  ✗ /commercial/devis/nouveau     color-contrast (serious) ×1
  ✗ /achats/demandes/nouvelle     color-contrast (serious) ×1
  ✗ /projets/nouveau              color-contrast ×1 + link-in-text-block ×1
```
Détail de la violation (`/projets/nouveau`) :
```
color-contrast | serious | wcag2aa, wcag143
  html  : <a class="text-[var(--accent)] hover:underline" href="/sites/nouveau">Créez-en un</a>
  motif : contraste 3,43 (premier plan #0795c4, fond #ffffff, 13 px) — ratio attendu 4,5:1
link-in-text-block | serious | wcag2a, wcag141
  motif : contraste 1,58:1 avec le texte environnant (#5b6b7f) ; aucun soulignement pour distinguer le lien
```
Les 22 autres pages sont **propres**, y compris toutes les pages de liste et d'administration.
**Conclusion : DI** pour D20 — la non-conformité est localisée (jeton `--accent` dans les textes
d'aide des formulaires), mais réelle.

### 2.8 Performance — banc rejoué et complété

```
DATABASE_URL="file:<scratch>/bench.db" npx prisma db push --skip-generate --accept-data-loss
DATABASE_URL="file:<scratch>/bench.db" npx tsx scripts/benchmark.ts 200 25
```
```
Insertion de 5000 pièces en 0.5s
  Liste factures (page 50, tri date)       p50=4.0ms  p95=4.2ms
  Rentabilité d'un projet (aggregate sum)  p50=0.1ms  p95=0.3ms
  Tableau de bord (groupBy type/statut)    p50=1.0ms  p95=1.1ms
  Encours total (aggregate global)         p50=0.4ms  p95=0.5ms
```
Contrôle de **pertinence** des mesures :
```
lignes avec projetId="PRJ-B-10" (filtre du banc) : 0
lignes du projet de code PRJ-B-10 (id réel)      : 25
→ la mesure « Rentabilité » porte sur un ensemble VIDE
```
Mesures ajoutées par le contre-audit, plus proches de ce que l'application sert réellement :
```
  liste avec jointure client+projet+count (page 1)  p50=5.3ms  p95=5.5ms
  liste page profonde (skip 4950)                   p50=6.6ms  p95=6.7ms
  reste à payer de 50 factures (N+1 simulé)         p50=6.7ms  p95=6.9ms
```
**Conclusion : DC.** La conclusion « p95 < 10 ms à 5 000 pièces » **résiste** au contre-contrôle, y
compris sur des requêtes plus coûteuses que celles du banc. L'instrument comporte néanmoins un défaut
(CA-10) et ne mesure ni le rendu HTTP ni le code applicatif.

### 2.9 Inventaire structurel — recomptage

```
find src -name '*.ts' -o -name '*.tsx' | wc -l                    # 227 fichiers (conforme à `07`)
find src/app -name 'page.tsx' | wc -l                             # 88 pages
find src/app -name 'route.ts'                                     # 4 routes API
grep -c '^model ' prisma/schema.prisma                            # 43 modèles
grep -oE 'onDelete: [A-Za-z]+' prisma/schema.prisma | sort | uniq -c   # 25 Cascade / 29 SetNull / 4 Restrict
grep -rn '\.\$transaction(' src --include='*.ts' | wc -l          # 44 transactions
grep -rho 'exigerPermissionAction' src/app --include='*.ts' | wc -l    # 98 gardes
```
**Conclusion : FV.** L'inventaire structurel de `07` est exact. Précision utile apportée par le
contre-audit : les **88 pages** mettent en perspective la couverture a11y de 3 pages (3,4 %) et la
couverture E2E de 2 pages de navigation (2,3 %).

---

## 3. Limites de cette vérification

- **Build de production non rejoué intégralement** (D4) : les artefacts `.next/` sont présents et
  cohérents, mais un `rm -rf .next && npm run build` n'a pas été exécuté pour ne pas détruire l'état
  de travail du développeur. Déclaration classée **NC**, non contestée.
- **Couverture de code non mesurée** : aucun instrument de couverture n'est configuré dans le projet
  (`vitest.config.ts` sans `coverage`), et le mandat interdit d'ajouter une dépendance. La couverture
  de code reste donc **inconnue des deux côtés**. L'analyse de `05` repose sur l'inventaire des points
  d'entrée réellement exercés, qui est une mesure plus sévère et plus pertinente.
- **Conformité fonctionnelle module par module non réauditée** de façon exhaustive : le contre-audit
  est *risk-based*. Les constats de ce domaine sont donc à **confiance Moyenne** (cf. `06`).
- **Conformité fiscale SYSCOHADA** : hors compétence d'un audit technique, comme l'indiquait déjà
  l'audit initial. **NC**, non contestée.
- **Aucun test d'intrusion** réseau ou infrastructure n'a été conduit : hors périmètre (pas de
  déploiement).
