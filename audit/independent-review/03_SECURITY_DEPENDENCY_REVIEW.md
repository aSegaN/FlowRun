# 03 — Sécurité, dépendances et exposition des API

> Axes 1 et 3 du mandat. Les 12 vulnérabilités déclarées sont analysées **une par une**, avec un
> verdict d'exploitabilité justifié. Le RBAC est vérifié par **inspection et tests négatifs réels**,
> pas par constat d'existence d'un middleware.

---

## Partie A — Les 12 vulnérabilités résiduelles

### A.1 Relevé de référence

```
npm audit                                → 12 vulnérabilités : 2 critiques, 6 hautes, 4 modérées
npm audit --omit=dev                     → 6 vulnérabilités  : 5 hautes, 1 modérée
npm audit --omit=dev --audit-level=high  → exit 1
Dépendances : prod 102 · dev 166 · optional 136 · total 305
```

**Premier écart de fond avec l'audit initial.** `audit/02` et `audit/09` (condition 2) affirment
*« plus aucune vuln high/critical runtime (12 restantes, toutes outillage dev/build) »* et
*« restes = outillage build/CLI : prisma CLI, postcss »*. L'arbre de **production** en contient
**6, dont 5 hautes**, parce que deux dépendances de production tirent des paquets vulnérables :

- `next@15.5.29` (dépendance de production) embarque `postcss@8.4.31` dans
  `node_modules/next/node_modules/postcss` ;
- `@prisma/client@6.16.2` (dépendance de production) a `prisma` en **peerDependency** `"*"`, ce qui
  place `prisma@6.19.3` → `@prisma/config` → `effect`, `deepmerge-ts` dans l'arbre de production.

L'affirmation est donc **exacte au sens de l'atteignabilité** (démontrée ci-après) mais **inexacte au
sens de l'arbre de dépendances**. La nuance importe : c'est la commande que la CI du projet utilise
pour prouver la condition, et cette commande échoue.

### A.2 Analyse d'atteignabilité au runtime applicatif

Deux contrôles indépendants, en lecture seule :

```
# 1. Quels paquets vulnérables le client applicatif charge-t-il réellement ?
node -e 'require("@prisma/client"); /* inspection de require.cache */'
  → paquets vulnérables chargés : AUCUN
    (ni effect, ni deepmerge-ts, ni @prisma/config, ni postcss, ni vite/vitest/tinypool/esbuild)

# 2. La sortie serveur du build contient-elle postcss ?
grep -rl "postcss" .next/server | wc -l     → 0
```

**Conclusion :** aucune des 12 vulnérabilités n'est **atteignable dans le processus qui sert
l'application** (`next start`). Ce point, central dans la déclaration initiale, est **confirmé**.
Conformément au mandat, cela ne suffit pas à déclarer les dépendances de build « sans risque » :
l'exposition de la **chaîne de développement** est évaluée séparément ci-dessous.

### A.3 Verdict par vulnérabilité

Légende des verdicts : **E** exploitable · **PE** potentiellement exploitable · **NE** non exploitable
dans le contexte démontré · **I** indéterminée.

| # | Paquet (version) | Sévérité | Avis | Position dans l'arbre | Usage réel | Scénario d'exploitation plausible | Verdict |
|:--:|---|:---:|---|---|---|---|:---:|
| 1 | `tinypool` ≤2.1.1 | **critique** | GHSA-5gmw-xhrv-c9v3 — *prototype pollution* dans les options de worker → RCE | transitive de `vitest` (**dev**) | pool de workers de Vitest, uniquement pendant `npm test` | Exige de contrôler les options de worker, c'est-à-dire d'exécuter déjà du code dans le processus de test. **Pertinent si la CI exécute un test issu d'une contribution non fiable.** Aucune CI active aujourd'hui (projet non versionné). | **NE** (PE en CI ouverte) |
| 2 | `tinypool` <2.1.2 | **critique** | GHSA-85c8-ppgw-ccpr — *prototype pollution gadget* dans `run()` → RCE | idem | idem | idem | **NE** (PE en CI ouverte) |
| 3 | `vitest` <3.2.6 | **critique** (CVSS 9.8) | GHSA-5xrq-8626-4rwp — lecture et exécution de fichier arbitraire **quand le serveur Vitest UI écoute** | directe (**dev**) | `package.json` ne contient **aucun** script `vitest --ui` ; le serveur UI n'est jamais démarré | Condition d'exploitation absente du projet. | **NE** |
| 4 | `@vitest/mocker` <4.1.11 | modérée | GHSA-82fw-gwwq-j7x9 — *path traversal* / lecture de fichier via *redirect mock* | transitive de `vitest` (**dev**) | aucun mock de redirection dans `tests/` | Nécessite un mock malveillant dans la suite de tests. | **NE** |
| 5 | `@vitest/mocker` <4.1.12 | modérée | GHSA-qxg6-89mg-rqv8 — injection de code via enregistrement de mock non authentifié | idem | idem | idem | **NE** |
| 6 | `vite` ≤6.4.3 | **haute** | GHSA-587h-7wmj-h5pm (`launch-editor`, contournement de `fs.existsSync` sur **Windows**) + 7 avis modérés/bas (traversée de `.map`, `server.fs.deny`, exécution cross-origin) | transitive de `vitest` (**dev**) | Vite n'est utilisé **que** comme pipeline de transformation de Vitest. **Aucun serveur de développement Vite n'est démarré** (Next utilise le sien) | Les avis à fort impact visent le *dev server* Vite et/ou Windows. Poste macOS, pas de dev server Vite. | **NE** |
| 7 | `esbuild` ≤0.24.2 | modérée | GHSA-67mh-4wv8-2f99 — tout site web peut interroger le serveur de développement et lire la réponse | transitive de `vite` (**dev**) | même raisonnement : pas de dev server exposé | Exige un dev server esbuild/Vite joignable depuis un navigateur pendant que le développeur visite un site hostile. | **NE** |
| 8 | `vite-node` ≤2.2.0-beta.2 | modérée | hérité de `vite` | transitive de `vitest` (**dev**) | exécution des tests | idem #6 | **NE** |
| 9 | `postcss` ≤8.5.22 (8.4.31 sous `next`, 8.5.34 au niveau racine) | **haute** | GHSA-6g55-p6wh-862q et GHSA-r28c-9q8g-f849 (CVSS 7,5) — lecture de fichier arbitraire via `sourceMappingURL` contrôlé par l'attaquant ; GHSA-qx2v-qp2m-jg93 — XSS via `</style>` non échappé | **arbre de PRODUCTION** via `next`, et direct via `@tailwindcss/postcss` | compilation CSS **au build et en dev** ; **0 occurrence dans `.next/server`** | Exige que PostCSS traite une **feuille de style fournie par un attaquant**. L'application ne compile que le CSS du dépôt ; aucune fonctionnalité n'accepte de CSS utilisateur. Risque réel **limité à la chaîne de build** : une dépendance CSS compromise pourrait faire lire un `.map` arbitraire **sur la machine de build**. | **NE** au runtime · **PE** au build |
| 10 | `next` 9.3.4-canary.0 – 16.3.0-preview.10 | modérée | dépend de `postcss` vulnérable (pas d'avis propre) | **production, directe** | framework applicatif | hérité de #9 | **NE** |
| 11 | `effect` ≤3.22.0 | **haute** | GHSA-7589-6fvf-x4pw — ReDoS dans la regex compilée de `Schema.TemplateLiteral` | arbre de production via `@prisma/client` → `prisma` (peer) → `@prisma/config` ; **usage CLI** | chargement de la configuration Prisma par la **CLI** (`prisma generate`, `migrate`) ; **non chargé par `@prisma/client`** (vérifié) | Exige une entrée hostile dans la configuration Prisma du dépôt. | **NE** |
| 12 | `deepmerge-ts` <8.0.0 | **haute** | GHSA-ggr8-5vv4-36mx — épuisement de pile sur fusion de graphes récursifs | idem #11 | idem | idem | **NE** |

### A.4 Correctifs disponibles et mesures compensatoires

| Vulnérabilités | Correctif | Nature du correctif | Recommandation du contre-audit |
|---|---|---|---|
| #1, #2, #3, #4, #5, #6, #7, #8 | `vitest@5.x` | **changement majeur** (vitest 2 → 5) | À planifier hors du périmètre d'un correctif de sécurité urgent : aucune de ces vulnérabilités n'est exploitable ici. **Ne pas** exécuter `npm audit fix --force`. |
| #9, #10 | `next@16.x` | **changement majeur** (Next 15 → 16) | Idem. Alternative moins intrusive : `overrides` npm forçant `postcss@^8.5.23` sous `next` — à valider par un build complet. |
| #11, #12 | `prisma@7.x` | **changement majeur** | Idem ; `prisma` n'est requis qu'en CLI. |

**Mesures compensatoires déjà en place (constatées) :** dépendances épinglées par
`package-lock.json` ; `allowScripts` restreint les scripts d'installation à 6 paquets identifiés ;
`serverExternalPackages` isole les binaires Prisma du *bundling*.

**Mesure compensatoire manquante (CA-08, P2).** Le projet se donne une garde CI :

```yaml
- name: Audit des dépendances runtime (aucune vuln high/critical)
  run: npm audit --omit=dev --audit-level=high
  continue-on-error: true          # ← la garde ne bloque jamais
```
`.github/workflows/ci.yml`. Deux problèmes cumulés : la garde est **non bloquante**, et la commande
qu'elle exécute **sort actuellement en code 1**. Son intitulé (« aucune vuln high/critical »)
affirme donc un résultat que la commande contredit. De plus, le projet **n'est pas un dépôt git**
(`git rev-parse` → *not a git repository*) : **cette CI n'a jamais été exécutée**, et aucune des
preuves de l'audit initial n'est adossée à une exécution CI.

---

## Partie B — RBAC et exposition des API

### B.1 Architecture de contrôle — ce qui est réellement vérifié

Le double verrou annoncé est bien implémenté dans les fonctions centrales
(`src/lib/autorisation.ts`) :

| Fonction | Session | Module accessible | Permission | Comportement au refus |
|---|:--:|:--:|:--:|---|
| `peut()` (ligne 37) | ✅ | ✅ (ligne 40) | ✅ | renvoie `false` |
| `exigerPermission()` (81) | ✅ | ✅ via `peut` | ✅ | `redirect('/refus')` — **tracé** par `refus/page.tsx:35` |
| `exigerPermissionAction()` (101) | ✅ | ✅ (105) | ✅ (111) | lève `ErreurAutorisation` — **non tracé** |

**FV** : les 4 routes API (`documents`, `export`, `rapports`, `recherche`) passent toutes par
`lireSession()` + `peut()`, donc par le double verrou. La recherche transverse interroge chaque
famille **sous condition de permission** (`api/recherche/route.ts:34,60,83,106,129,155`) : aucune
fuite par suggestion. Vérifié en HTTP (§B.3).

### B.2 CA-05 (P2) — Neuf actions sensibles ne vérifient qu'un seul des deux verrous

Inventaire exhaustif des fonctions `export async function` des 18 fichiers d'actions. Neuf
contournent `exigerPermissionAction` au profit d'un contrôle manuel :

```js
const session = await lireSession();
if (!session || (!session.estSuperAdmin && !session.permissions.has("<perm>"))) return;
```

| Action | Fichier:ligne | Permission testée | Module vérifié ? | Effet de l'action |
|---|---|---|:--:|---|
| `changerStatutActivite` | `projets/operations-actions.ts:92` | `activite.modifier` | ❌ | change un statut |
| `supprimerActivite` | `projets/operations-actions.ts:115` | `activite.annuler` | ❌ | **SUPPRESSION physique** (`tx.activite.delete`) |
| `supprimerActiviteIntervention` | `projets/operations-actions.ts:266` | `ordre_travail.modifier` | ❌ | **SUPPRESSION physique** |
| `leverReserve` | `projets/operations-actions.ts:352` | `pv_reception.modifier` | ❌ | lève une réserve de PV |
| `changerStatutRisque` | `qhse/actions.ts:113` | `risque.modifier` | ❌ | change un statut |
| `changerStatutAction` | `qhse/actions.ts:159` | `action_corrective.modifier` | ❌ | change un statut |
| `supprimerTemps` | `rh/actions.ts:106` | `feuille_temps.annuler` | ❌ | **SUPPRESSION physique** |
| `supprimerHabilitation` | `rh/actions.ts:152` | `collaborateur.modifier` | ❌ | **SUPPRESSION physique** |
| `annulerPiece` | `commercial/actions.ts:569-581` | `devis.annuler` / `facture.annuler` | ❌ | **annulation d'une facture** |

**Impact.** La désactivation d'un module (`administration/modules`) ou sa restriction par rôle
devient contournable pour ces neuf opérations : un utilisateur conservant la permission de ressource
agit toujours, en appelant la server action directement. Il ne s'agit **pas** d'une escalade vers des
droits non détenus — le verrou « permission » tient — mais d'un **contournement de la défense en
profondeur**, en contradiction directe avec l'invariant documenté *« Deux verrous indépendants, tous
deux obligatoires »* (`autorisation.ts:9-12`) et avec `audit/05` §B (« Double verrou **obligatoire** »).

**Effet aggravant.** Sept de ces neuf actions sont de type `Promise<void>` et font `return` en silence
au refus : aucun message pour l'utilisateur et **aucune trace au journal d'audit**. Par ailleurs,
`exigerPermissionAction` lui-même ne trace pas les refus : la journalisation des accès refusés
(`ACCES_REFUSE`) n'existe que dans les 3 routes API et la page `/refus`. La déclaration de `audit/05`
§G (« Journal d'audit sur … /accès refusé/ ») est donc **partiellement confirmée** : elle ne couvre pas
les ~98 gardes d'actions.

### B.3 CA-03 (P1) — Le cloisonnement documentaire s'arrête au fichier

**Test négatif conduit en HTTP réel** sur base E2E jetable. Profil créé pour l'occasion, ne portant
qu'une seule permission, `document.lire` — le droit que l'audit initial qualifie lui-même de
*« volontairement large »* (`autorisation.ts:52`).

Pièces plantées dans la base jetable : un document `C2` rattaché à une collaboratrice
(« Contrat de travail + sanction disciplinaire », salariée *Fatou Ndiaye*) et un document `C3`
(« Pacte d'actionnaires (secret) »).

```
1) Service du fichier (contrôle objet)
   GET /api/documents/<RH>  -> 403   ✅ conforme (peutLireDossierRh)
   GET /api/documents/<C3>  -> 403   ✅ conforme (document.administrer requis)

2) Liste et export des métadonnées
   GET /documents            -> 200
        titre de la pièce RH visible   : OUI  (fuite)
        nom du collaborateur visible   : OUI  (fuite)
        titre du document C3 visible   : OUI  (fuite)
   GET /api/export/documents -> 200 — 2 lignes sensibles exportées :
     Contrat de travail + sanction disciplinaire;Contrat;C2 — Confidentiel;10 o;;;;Fatou Ndiaye;30/11/2026
     Pacte d'actionnaires (secret);Autre;C3 — Secret;10 o;;;;;30/11/2026

3) Contrôle de cohérence — les autres exports résistent
   GET /api/export/collaborateurs -> 403     GET /api/rapports/finances -> 403
   GET /api/export/factures-vente -> 403     GET /api/recherche?q=Nd    -> 200 (filtré, aucune fuite)
```

**Cause technique.** `requeteDocuments()` (`src/lib/exports/requetes.ts:332-349`) construit un `where`
qui ne comporte **que** `archiveLe`, `categorie`, `confidentialite` et une recherche plein texte —
tous pilotés par l'URL, **aucun** issu de la session. Ce même constructeur est utilisé par :
- la page de liste : `src/app/(app)/documents/page.tsx:46` ;
- le descripteur d'export : `src/lib/exports/registre.ts:502-535`, dont les colonnes incluent
  explicitement **« Confidentialité »** et **« Collaborateur »** (prénom + nom).

L'attaquant n'a besoin d'aucune manipulation : il lui suffit d'ouvrir `/documents` ou de cliquer sur
« Exporter ». Le filtre `?confidentialite=C3` permet même de **cibler** les documents secrets.

**Pourquoi P1.** (a) La remédiation AUD-004 est déclarée effective alors qu'elle ne couvre qu'un des
trois points d'accès ; (b) l'exposition porte sur des **données personnelles de salariés** associées à
des intitulés révélateurs (contrat, sanction disciplinaire, pièce d'identité) ; (c) elle est
atteignable sans condition particulière par tout profil doté d'un droit délibérément large.

### B.4 Tentatives d'accès direct aux API — résultat consolidé

| Vecteur testé | Résultat | Qualif. |
|---|---|:--:|
| `GET /api/documents/<id>` sans session | **401** | FV |
| `GET /api/documents/<id>` sans `document.lire` | **403** | FV |
| `GET /api/documents/<id>` pièce RH sans droit RH | **403** (tracé) | FV |
| `GET /api/documents/<id>` document C3 sans `document.administrer` | **403** (tracé) | FV |
| `GET /api/export/<entite>` sans la permission du descripteur | **403** (tracé) | FV |
| `GET /api/rapports/<rapport>` sans les permissions métier | **403** (tracé) | FV |
| `GET /api/recherche` — fuite par suggestion | aucune : filtrage par famille | FV |
| Page protégée sans session | redirection `/connexion` | FV |
| **Liste et export de documents — cloisonnement objet** | **fuite C3 + RH** | **DI** |
| **Server actions — verrou module** | **contourné sur 9 actions** | **DI** |

### B.5 IDOR et isolation des données

- **Paramètres d'URL** : le tri est restreint à une liste blanche (`liste.ts:25-37`, commentaire
  explicite) et chaque filtre est lu nommément par un constructeur dédié. **Aucune injection de
  colonne ou de clause `where` arbitraire** n'est possible. **FV.**
- **Pas d'IDOR classique sur les identifiants** : le modèle d'autorisation est fondé sur le rôle, non
  sur l'appartenance. Il n'existe pas de notion de « mes données » à contourner, sauf pour les
  documents (§B.3) et les pièces RH.
- **CA-13 (P3) — défaut ouvert sur les modules.** `session.ts:107` :
  `if (idsRoles.size === 0 || auMoinsUnRoleOuvert) modulesAccessibles.add(m.code);`.
  Un utilisateur **sans aucun rôle** obtient l'accès à **tous** les modules actifs. L'impact pratique
  est nul aujourd'hui (sans rôle, aucune permission n'est détenue), mais la valeur par défaut est
  *fail-open* alors que tout le reste du modèle est *fail-closed*.

### B.6 Séparation des fonctions sensibles

**FV** : contrairement à ce que laissait craindre AUD-001, le helper unique est bien branché sur les
quatre actes engageants, y compris l'émission de facture :

| Point d'application | Fichier:ligne | Résultat du contrôle utilisé ? |
|---|---|:--:|
| Approbation d'une demande d'achat | `achats/actions.ts:132` | ✅ `if (!separation.conforme) return` |
| Validation d'une maintenance | `equipements/maintenance-actions.ts:158` | ✅ |
| Facturation d'une commande | `commercial/actions.ts:372` | ✅ |
| Facturation directe d'un devis | `commercial/actions.ts:439` | ✅ |

**CA-15 (P3) — exemption non signalée dans la synthèse.** `controleSeparationDesTaches`
(`autorisation.ts:146-152`) **autorise systématiquement le super administrateur** à valider sa propre
pièce. Le code le documente et l'opération est tracée ; la docstring le mentionne. Mais la synthèse
sécurité (`audit/05` §C) présente « Achats ✅ / Maintenance ✅ » sans cette réserve, alors que dans une
PME où l'administrateur saisit et valide, l'exemption **annule le contrôle en pratique**.

### B.7 Autres constats de sécurité

| Réf. | Constat | Sévérité |
|---|---|:---:|
| **CA-16** | La CSP (`src/middleware.ts`) exclut `/api` de son `matcher` (ligne 49), alors que `/api/documents/[id]` sert des fichiers **téléversés** avec `Content-Disposition: inline` pour les PDF et les images. Atténuations réelles : allowlist sans `html`/`svg`, validation par *magic bytes*, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`. Risque résiduel faible et théorique (JavaScript embarqué dans un PDF rendu en même origine). | **P3** |
| **CA-17** | `signatureCompatible` valide `heic` sur `ftyp` à l'offset 4 (`stockage.ts:60`), signature partagée avec MP4/MOV : un fichier vidéo renommé `.heic` passe. Impact limité (servi en `image/heic`, non exécutable). | **P3** |
| — | Authentification, sessions, anti-bruteforce, politique de mot de passe, égalisation du temps de vérification : **conformes à la description**, contrôlés ligne à ligne. Aucune réserve. | **FV** |
| — | SQL brut : un seul usage (`VACUUM INTO` dans `sauvegarde.ts`), chemin non contrôlé par l'utilisateur. `eval`/`new Function` : 0. `dangerouslySetInnerHTML` : 1 occurrence, script de thème statique. **FV** | — |

---

## Synthèse de l'axe sécurité

**Les fondations sont solides et l'essentiel des déclarations tient.** Les 12 vulnérabilités ne sont
pas atteignables à l'exécution — ce point est confirmé, et c'est important. L'authentification, la
gestion de session, le durcissement des téléversements, la CSP par nonce, le cloisonnement des
4 routes API et la séparation des tâches sont **vérifiés conformes**.

**Deux écarts empêchent néanmoins de valider la condition 4 du Grade S** (« aucun contrôle RBAC
critique contournable ») :

1. **CA-03 (P1)** — le cloisonnement documentaire C3/RH ne s'applique ni aux listes ni aux exports :
   divulgation **effective et démontrée** de métadonnées confidentielles et de données personnelles.
2. **CA-05 (P2)** — neuf actions sensibles, dont quatre suppressions physiques et l'annulation de
   facture, n'appliquent qu'un seul des deux verrous annoncés obligatoires, et refusent en silence
   sans trace.

À quoi s'ajoute **CA-08 (P2)** : la garde de sécurité de la CI est décorative et actuellement en
échec, et la CI elle-même n'a jamais pu s'exécuter.
