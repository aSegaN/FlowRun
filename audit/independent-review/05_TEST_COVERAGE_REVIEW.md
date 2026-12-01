# 05 — Qualité des tests et couverture réellement démontrée

> Axe 4 du mandat. Les suites ont été **rejouées**, puis analysées sur leur contenu : ce qu'elles
> exercent, ce qu'elles affirment, et ce qu'elles ne peuvent pas détecter.
> Principe directeur appliqué : *un test réussi ne prouve que le comportement effectivement couvert
> par ce test*.

---

## 1. Reproductibilité — les chiffres sont exacts

```
npx vitest run           → Test Files 18 passed (18) · Tests 191 passed (191) · 4,73 s
npx playwright test      → 10 passed (29,4 s)
npx tsc --noEmit         → exit 0, aucune sortie
```

| Déclaration | Résultat | Qualif. |
|---|---|:---:|
| 191 tests unitaires et d'intégration réussis | **191/191** | **DC** |
| 10 tests E2E réussis | **10/10** | **DC** |
| 0 erreur TypeScript | **0** | **FV** |

**Aucun test ignoré, conditionnel ou désactivé.** Contrôle exhaustif :
```
grep -rnE '\.(skip|todo|only|skipIf|runIf)\b' tests/        → 0 occurrence
```
C'est un point positif notable : beaucoup de suites « 100 % vertes » le sont grâce à des `skip`.
Ce n'est pas le cas ici.

**Densité d'assertions :** 470 `expect(` pour 191 tests, soit **2,5 assertions par test** — densité
saine, loin des tests creux.

| Fichier | Tests | Assertions |
|---|--:|--:|
| `tests/validation.test.ts` | 37 | 85 |
| `tests/autorisation.test.ts` | 23 | 49 |
| `tests/ventes.test.ts` | 22 | 68 |
| `tests/operations.test.ts` | 16 | 37 |
| `tests/securite.test.ts` | 14 | 30 |
| `tests/achats.test.ts` · `tests/phase4.test.ts` | 11 · 11 | 27 · 33 |
| `tests/export.test.ts` · `tests/numerotation.test.ts` · `tests/durcissement.test.ts` | 9 · 8 · 8 | 10 · 12 · 22 |
| **`tests/integration/*` (8 fichiers)** | **27** | **97** |
| **Total** | **191** | **470** |

---

## 2. CA-06 (P2) — Le constat central : les tests ne traversent pas le code audité

### 2.1 La mesure

Inventaire exhaustif des points d'entrée applicatifs réellement **exécutés** par la suite :

```
grep -rn "from \"@/app" tests/
  → tests/integration/api-documents.test.ts:20 : import { GET } from "@/app/api/documents/[id]/route"
  → tests/autorisation.test.ts:198-199 : chemins de fichiers en CHAÎNES DE CARACTÈRES (lecture, pas exécution)
```

| Catégorie de point d'entrée | Inventaire | Exécutés par les tests | Couverture |
|---|--:|--:|--:|
| Server actions exportées (18 fichiers) | **~95** | **0** | **0 %** |
| Routes API (`route.ts`) | 4 | 1 | **25 %** |
| Pages (`page.tsx`) | 88 | 0 (2 visitées en E2E) | **2,3 %** |
| Modules de logique (`src/lib/*`) | 24 importés | 24 | bonne |

**Aucune des 95 server actions n'est exécutée par un test.** Les 98 gardes
`exigerPermissionAction`, les 4 contrôles de séparation des tâches, les plafonds de règlement et
d'avoir, les transitions de statut appliquées et les transactions réelles **ne sont jamais
traversés**.

### 2.2 Les tests d'intégration réimplémentent la logique qu'ils prétendent valider

Ce n'est pas une déduction : les tests le déclarent eux-mêmes.

`tests/integration/chaine-commerciale.test.ts:12-17` :
> *« Test d'INTEGRATION sur base isolee : **on reproduit exactement la logique des server actions**
> (helpers purs de `ventes.ts` + ecritures Prisma + numerotation transactionnelle + recalcul de
> reglement), et on verifie de bout en bout la coherence statut / numero / totaux »*

Le test définit sa propre fonction `creerPiece()` (lignes 24-69) qui duplique ce que fait
`creerPieceVente` dans l'action réelle, puis fait progresser les statuts par
`prisma.pieceVente.update()` directs.

**Conséquence méthodologique** : le test valide **le test**. Toute divergence entre la
réimplémentation et l'action réelle est invisible. C'est exactement ce qui s'est produit :

| Défaut trouvé par le contre-audit | Le test d'intégration pouvait-il le voir ? |
|---|---|
| CA-01 — plafond anti trop-perçu non atomique | **Non** : `concurrence.test.ts:92-107` réimplémente le plafond **et** l'exécute séquentiellement |
| CA-02 — avoirs cumulés non plafonnés | **Non** : le contrôle de plafond de `creerAvoir` n'est appelé par aucun test |
| CA-03 — fuite C3/RH en liste et export | **Non** : `couverture-modules.test.ts` appelle `d.charger({})` avec une session `estSuperAdmin: true` |
| CA-05 — verrou module absent de 9 actions | **Non** : aucune action n'est exécutée |

### 2.3 Trois tests dont la valeur probante est quasi nulle

**(a) Le test de « câblage » de la séparation des tâches — une recherche de chaîne**

`tests/autorisation.test.ts:196-210` :
```ts
const contenu = readFileSync(fileURLToPath(url), "utf8");
expect(contenu, `${nom} doit importer le helper`).toContain("controleSeparationDesTaches");
const appels = contenu.match(/controleSeparationDesTaches\s*\(/g) ?? [];
expect(appels.length).toBeGreaterThanOrEqual(1);
```
Le test vérifie que **le fichier source contient une sous-chaîne**. Il resterait vert si le résultat
de l'appel était ignoré, si l'appel était placé dans une branche morte, ou s'il portait sur le mauvais
identifiant. Son propre commentaire l'assume : *« garde-fou de non-regression en attendant la suite
d'integration »* — mais l'audit initial le porte en preuve de la levée d'AUD-001.

**(b) Quatre tests pour un seul comportement**

`tests/autorisation.test.ts:161-169` :
```ts
it.each(["devis", "commande", "facture", "demande d'achat"])(
  "refuse que le createur valide lui-meme : %s",
  (piece) => {
    const s = session({ id: "createur" });
    const r = controleSeparationDesTaches(s, "createur");   // ← même appel, mêmes arguments
    expect(r.conforme, `${piece} : …`).toBe(false);
  });
```
Le paramètre `piece` **n'est utilisé que dans le message d'erreur**. Les quatre cas invoquent la
fonction avec des arguments identiques : **4 tests = 1 comportement**. Le décompte de 191 inclut cette
inflation.

**(c) La « couverture par module » ne couvre pas les modules**

`tests/integration/couverture-modules.test.ts:60-70`, « module Équipements : cycle de maintenance » :
```ts
const maint = await prisma.maintenanceEquipement.create({ data: { … statut: "PLANIFIEE" } });
await prisma.maintenanceEquipement.update({ where: { id: maint.id }, data: { statut: "REALISEE" } });
const validee = await prisma.maintenanceEquipement.update({ … data: { statut: "VALIDEE" } });
expect(validee.statut).toBe("VALIDEE");
```
Trois écritures brutes et une assertion sur la valeur qu'on vient d'écrire. Le test **resterait vert
si l'action `validerMaintenance` était supprimée du produit** — avec son contrôle de séparation des
tâches et sa validation de transition.

Quant à la « preuve que chaque entité exportable a une voie d'export câblée » (lignes 18-44), elle
vérifie que chaque descripteur a un titre non vide, une permission bien nommée, au moins une colonne
et un BOM UTF-8 : un **test de fumée sur le registre**, pas un parcours CRUD→export. C'est pourtant à
ce fichier que `audit/02` attribue *« Conformité +1,5 et Workflows +0,5 »*.

---

## 3. CA-09 (P2) — Le test de concurrence tourne dans des conditions plus favorables que la réalité

```ts
// tests/integration/chemin-base.ts:19-25
export const URL_BASE_TEST_RUNTIME = `${URL_BASE_TEST}?connection_limit=1&socket_timeout=20`;
// « connection_limit=1 sérialise les écritures sur une seule connexion, ce qui reflète le
//   modèle mono-écrivain de SQLite et évite les « database is locked » sous les tests de
//   concurrence (AUD-007). »
```

L'application, elle, n'impose **aucune** limite : `.env` → `DATABASE_URL="file:…/flowrun.db"`.
Mesure du parallélisme effectif du client applicatif :

```
cpus = 14 · 1 requête : 312 ms · 4 en // : 303 ms (ratio 0,97×)
→ le client unique exécute les requêtes EN PARALLÈLE (pool > 1 connexion)
```

Le test de concurrence **neutralise donc précisément la condition** qu'il prétend éprouver. Son
résultat (40 numérotations sans doublon ni trou) reste **valide pour la numérotation** — qui est
protégée par un `upsert` atomique et une contrainte `@unique` — mais il ne peut, par construction,
révéler aucune course de type lecture-puis-écriture. C'est le mécanisme même de CA-01.

De plus, le plafond anti trop-perçu est testé dans ce fichier
(`concurrence.test.ts:109-114`) **séquentiellement** : `await encaisser(150_000)` puis
`await encaisser(60_000)`… Le titre du `describe` — *« idempotence des encaissements et plafond anti
trop-perçu »* — se trouve sous un fichier intitulé « concurrence », ce qui laisse croire à un test
concurrent du plafond. **Il n'en existe aucun.**

---

## 4. Les quatre couvertures, distinguées

Le mandat demande de ne pas confondre les natures de couverture. État réel :

| Nature de couverture | Mesure | État |
|---|---|---|
| **Couverture de code** | aucun instrument configuré (`vitest.config.ts` sans `coverage`) ; l'ajout d'une dépendance est hors périmètre | **inconnue des deux côtés** |
| **Couverture des exigences** | pas de matrice exigence → test ; `audit/06` liste 5 chaînes métier, chacune ayant un test, mais qui n'appelle pas le code applicatif | **faible et non traçable** |
| **Couverture des workflows** | 5 chaînes en intégration (réimplémentées) ; **0 workflow métier en E2E** | **non démontrée au niveau applicatif** |
| **Couverture du périmètre d'audit** | déclarée « ~95 % » sans méthode de calcul documentée dans `audit/01` ni `audit/02` | **non reconstituable → NC** |

### 4.1 Sur les « ~95 % de couverture d'audit »

Le contre-audit a cherché la méthode dans `audit/01_AUDIT_SCOPE_AND_METHOD.md` et
`audit/02_SCORECARD.md`. Elle n'y figure pas : le chiffre apparaît comme une **appréciation globale**
(« static + exécuté : intégration, E2E, a11y, perf, build ») sans numérateur, dénominateur ni unité.
Il n'est donc **ni vérifiable ni réfutable**. Qualification : **NC — contrôle non conclu faute de
preuves**.

Pour fixer des ordres de grandeur **mesurables** à la place :

| Indicateur mesurable | Valeur |
|---|--:|
| Server actions exécutées par un test | 0 / ~95 (**0 %**) |
| Routes API exécutées par un test | 1 / 4 (**25 %**) |
| Pages visitées en E2E | 2 / 88 (**2,3 %**) |
| Pages auditées en accessibilité (audit initial) | 3 / 88 (**3,4 %**) |
| Modules `src/lib` importés par un test | 24 (bonne couverture de la logique pure) |
| Workflows métier parcourus de bout en bout **via le produit** | **0 / 5** |

### 4.2 Tests négatifs — réellement présents, mais étroits

Le crédit est dû : les tests négatifs existent et sont pertinents.

| Test négatif | Portée |
|---|---|
| `api-documents.test.ts` — 401 sans session, 403 sans `document.lire`, 403 pièce RH, 403 C3 | la **seule** route testée |
| `acces-refuse.spec.ts` (E2E) — redirection `/connexion`, 401 API, racine protégée | pertinent |
| `achats.test.ts`, `operations.test.ts` — transitions de statut interdites | logique pure, bonne qualité |
| `durcissement.test.ts` — contenu trahissant son extension refusé, temps de vérification égalisé | pertinent |
| `concurrence.test.ts` — encaissement supérieur au reste refusé | réimplémenté et séquentiel |

Ce qui manque : **un seul test négatif sur une server action**. C'est précisément là que CA-05 se
loge.

---

## 5. Indépendance des jeux de données

**Point fort, vérifié.** L'isolation est sérieuse et mieux faite que dans beaucoup de projets :

- base SQLite jetable créée par `global-setup` via `prisma db push`, détruite en fin de suite, avec
  nettoyage des fichiers `-wal`/`-shm` (`tests/integration/global-setup.ts`) ;
- `DATABASE_URL` injecté par `vitest.config.ts` : **jamais** la base de développement ;
- base E2E dédiée et seedée, serveur Next de test sur le port 3101 ;
- entités créées avec des identifiants aléatoires (`randomUUID().slice(0,8)`), ce qui rend les tests
  indépendants entre eux ;
- `fileParallelism: false` pour éviter les verrous d'écriture.

**Réserve (P3)** : les tests **commettent réellement** dans la base jetable sans la réinitialiser
entre fichiers (`support.ts:10-13`, assumé). Les suites restent indépendantes grâce aux identifiants
aléatoires, mais les compteurs de séquence sont partagés — d'où les tests qui lisent le compteur
*avant* puis vérifient un delta. C'est correct, mais fragile à l'ajout de nouveaux tests.

---

## 6. Ce que les tests prouvent effectivement

Pour être juste : **170 tests unitaires de logique pure, de bonne qualité**, couvrant correctement :

- le calcul monétaire (HT, remise, TVA par taux, TTC, arrondis en entiers F CFA) — 22 tests, 68 assertions ;
- la validation Zod des formulaires — 37 tests, 85 assertions ;
- les prédicats d'autorisation (`peut`, `peutUneDe`, `peutLireDossierRh`, `controleSeparationDesTaches`) — 23 tests ;
- les machines à états (devis, commande, facture, demande d'achat, OT, PV, incident) ;
- le moteur CSV (BOM, séparateur, CRLF, échappement, cellules vides) — 9 tests ;
- le hachage et les jetons, l'anti-bruteforce, les *magic bytes* ;
- la numérotation et son rollback transactionnel.

**C'est une bonne suite de tests unitaires.** Ce n'est pas une suite d'intégration applicative, et
elle ne peut pas étayer les conclusions de conformité fonctionnelle et de workflows qui lui sont
attribuées dans `audit/02` (domaines 4, 5 et 6, pour 40 points de pondération).

---

## 7. Qualification de l'axe

| Champ | Valeur |
|---|---|
| **Identifiant** | CA-06 |
| **Sévérité** | **P2 — Significative** (élève le risque des autres défauts sans constituer lui-même un défaut d'exécution) |
| **Description** | Les preuves de test n'exercent aucun point d'entrée applicatif : 0 server action sur ~95, 1 route API sur 4, 0 workflow métier en E2E. Les tests d'intégration réimplémentent la logique des actions ; trois tests ont une valeur probante quasi nulle (recherche de chaîne, `it.each` dupliqué, `prisma.update` bruts). |
| **Cause probable** | Difficulté réelle d'invoquer des Server Actions Next hors contexte de requête ; contournée par réimplémentation plutôt que par un harnais HTTP ou un test E2E métier. |
| **Preuve** | `grep -rn "from \"@/app" tests/` → 1 occurrence ; docstring `chaine-commerciale.test.ts:15` ; `autorisation.test.ts:196-210` ; `couverture-modules.test.ts:60-70` ; corrélation avec CA-01/02/03/05 |
| **Impact** | Les régressions sur les actions réelles ne sont pas détectables. Les quatre P1 de ce contre-audit vivent dans du code non testé. La maturité **5,00/5 (« excellence démontrée et testée »)** attribuée au domaine 6 n'est pas soutenable. |
| **Reproductibilité** | Systématique (analyse statique) |
| **Recommandation** | (1) Un harnais appelant les server actions réelles avec une session injectée, ou des tests E2E Playwright parcourant les workflows via l'interface ; (2) au minimum un test par action financière sensible (`encaisserFacture`, `payerFactureAchat`, `creerAvoir`, `annulerPiece`, `facturerCommande`) ; (3) remplacer le test de câblage par recherche de chaîne par un test de comportement ; (4) aligner les conditions du test de concurrence sur la configuration applicative (retirer `connection_limit=1`) ; (5) documenter la méthode de calcul de la couverture d'audit, ou retirer le chiffre. |
| **Test de validation** | `grep -rn "from \"@/app" tests/` doit retourner au moins une entrée par fichier d'actions financières ; les tests de CA-01 et CA-02 doivent **échouer** sur le code actuel et passer après correction. |

---

## 8. Synthèse

**Les chiffres annoncés sont exacts et reproductibles** : 191 + 10 tests verts, sans aucun `skip`,
avec une isolation de base de données exemplaire. Il y a là un travail réel.

**Mais un nombre élevé de tests ne constitue pas une preuve de robustesse**, et c'est la
démonstration la plus nette de ce contre-audit : les 191 tests n'ont pas vu — et ne *pouvaient* pas
voir — les quatre P1 identifiés, parce qu'aucun d'eux n'exécute le code où ces défauts résident.

Les conditions éliminatoires n°6 (« tests probants sur les mécanismes critiques ») et n°7
(« couverture d'audit suffisante pour conclure ») ne sont donc **pas établies au niveau de preuve
requis par le Grade S**.
