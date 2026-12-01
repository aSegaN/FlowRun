# Journal d'avancement — FlowRun

> Tenu à jour à chaque incrément livré. Les phases suivent la stratégie de développement
> définie au lancement du projet.

---

## Phase 1 — Socle ERP · livrée le 2026-11-27

### Nom et marque

L'application s'appelle **FlowRun**. Le dossier portait déjà ce nom : il est retenu. Le produit
garde un nom distinct de l'entreprise (FLOW NRG) pour rester identifiable dans la navigation, les
e-mails, les sauvegardes et, plus tard, face à un prestataire ou un repreneur. Lecture directe :
*faire tourner l'entreprise*.

Le design reprend la charte existante (`03_Marque_et_communication`) : navy `#0F2C49` des
livrables, bleu onde `#0CB5EB` en accent strictement réservé aux éléments de marque. Le symbole
« onde » a été **redessiné à la main en SVG** pour l'interface : les fichiers vectorisés de la
charte pèsent 30 à 107 Ko (sortie VTracer depuis du matriciel), trop lourds et non recolorables
pour un élément présent sur chaque écran. Le tracé maison fait 400 octets, prend la couleur du
texte et reste net à toutes les tailles. Les lockups d'origine restent utilisés tels quels sur la
page de connexion.

**Écart assumé à la charte :** elle demande d'éviter le vert et le teal. Ils sont absents de
l'identité, mais un vert désaturé sert de couleur sémantique pour les statuts « payé », « validé »,
« conforme ». Sur ces statuts, l'ambiguïté coûterait plus cher que l'écart chromatique.

### Fonctionnalités réalisées

| Domaine | Détail |
|---|---|
| Authentification | Sessions en base, cookie `httpOnly`, empreinte seule stockée, scrypt, blocage après 5 échecs, révocation en cascade |
| RBAC | 9 rôles, 191 permissions, 10 modules, rôles personnalisés, séparation des tâches |
| Modules | Activation globale + restriction par profil, dépendances vérifiées dans les deux sens |
| Référentiels | Tiers (+ contacts), sites, prestations, équipements, collaborateurs — CRUD complet |
| Projets | Multisites, budget, marge, avancement, statut par site, contrôles de cycle de vie |
| Documents | GED, rattachements, confidentialité C0–C3, service sous contrôle de permission |
| Administration | Paramètres société, utilisateurs, rôles, modules, journal d'audit, sauvegardes |
| Interface | Dashboard connecté, thèmes clair/sombre, responsive, recherche globale ⌘K |

### Tests exécutés

`npm test` — **60 tests, 4 fichiers, tous au vert.**

- `securite.test.ts` (10) : hachage, sel aléatoire, normalisation unicode, empreintes malformées,
  robustesse exigée, unicité des jetons de session
- `autorisation.test.ts` (18) : double verrou module + permission, super administrateur,
  cohérence du catalogue, séparation saisie/approbation/paiement, absence de cycle de dépendances
- `numerotation.test.ts` (8) : format, séries par type et par année, incrément sans trou,
  **non-consommation du compteur en cas d'échec**
- `validation.test.ts` (24) : montants XOF entiers, NINEA, RCCM, téléphone sénégalais, schémas
  métier, formatage

`npm run build` — build de production réussi, **38 routes**.

Parcours vérifiés dans le navigateur : connexion, dashboard avec données réelles, liste des tiers,
bascule de thème, déconnexion, et **refus d'accès serveur** — un profil Opérations ouvrant
`/administration/utilisateurs` est redirigé vers `/refus?p=utilisateur.lire`, avec trace au journal.

### Anomalies rencontrées et corrigées

1. **`create-next-app` refuse le nom `FlowRun`** (majuscules interdites par npm). Projet
   échafaudé à la main — meilleur contrôle de la structure au passage.
2. **`npm install` en échec réseau (ETIMEDOUT)** dans le dossier Google Drive. Diagnostic : ce
   n'est pas le réseau mais la couche de synchronisation Drive qui bloque l'écriture de milliers
   de fichiers. Contourné, puis constat que npm remplace les liens symboliques : `node_modules`
   et `.next` vivent finalement dans le projet. **La base SQLite, elle, reste hors de Drive** —
   c'est le point qui compte vraiment pour l'intégrité des données.
3. **`.next` déporté cassait la résolution de modules** (`react/jsx-runtime` introuvable au build,
   Node résolvant depuis le chemin réel hors projet). Lien retiré.
4. **Vulnérabilité Next.js 15.5.4** (CVE-2025-66478) signalée à l'installation → passage en
   **15.5.29**, version corrigée de la même ligne.
5. **`server-only` absent** puis bloquant en test → installé, et neutralisé par un alias Vitest :
   on teste la logique d'autorisation, pas la frontière client/serveur de Next.
6. **Trois tests en échec sur mes propres fixtures** (noms à un caractère alors que le schéma en
   exige deux). Le code était juste ; les tests ont été corrigés, et un test explicite sur la
   longueur minimale ajouté.
7. **Action serveur renvoyant une valeur dans un `<form action={…}>`** (suppression de rôle) :
   refusé par le typage React. Remplacé par un composant client avec confirmation et affichage de
   l'erreur sur place — meilleure UX que le `<form>` initial.

### Points à valider par un tiers

- **Régime fiscal** : le paramétrage suppose la CGU sans TVA. Le régime réellement applicable, le
  seuil de bascule et les obligations de facturation électronique doivent être confirmés par un
  expert-comptable avant toute émission de facture.
- **Numérotation** : le format `PREFIXE-ANNEE-NNNN` suit la charte de nommage interne. À
  confronter aux attentes du comptable avant la première facture réelle.

---

## Phase 2 — Commercial et financier · livrée le 2026-11-27

### Fonctionnalités réalisées

| Domaine | Détail |
|---|---|
| Pièces de vente | Modèle unique `PieceVente` (devis, proforma, commande, facture, facture d'acompte, avoir) + lignes. Montants figés à l'émission |
| Devis / proforma | Saisie de lignes depuis le catalogue, totaux HT/TVA/TTC en direct, cycle de vie (brouillon → envoyé → accepté/refusé), validation par un tiers distinct |
| Chaîne intégrée | Devis accepté → commande → facture, ou facturation directe. Aucune ressaisie : les lignes se recopient |
| Facturation | Totale, par acompte (% de la commande), échéance automatique selon le délai société |
| Avoirs | Avoir total ou partiel sur facture émise, qui réduit le reste à payer sans effacer la facture |
| Trésorerie | Comptes (banque, caisse, mobile money), journal unique des mouvements, soldes calculés |
| Encaissements | **Règle anti-double-saisie** : le « réglé » n'est jamais saisi ; il se calcule depuis les mouvements imputés, et le statut de la facture se met à jour seul |
| Dépenses | Dépenses fournisseurs et notes de frais, circuit soumission → approbation (séparation des tâches) → paiement en trésorerie |
| Documents PDF | Devis et factures en page d'impression A4 (mentions légales, franchise CGU), enregistrables en PDF par le navigateur — zéro dépendance |
| Tableau de bord financier | Trésorerie, créances à recouvrer (triées par urgence), encaissé cumulé, dépenses, soldes par compte |

### Tests exécutés

`npm test` — **82 tests, 5 fichiers, tous au vert** (22 ajoutés en phase 2).

- `ventes.test.ts` (22) : calcul de ligne (remise sur brut, TVA sur net, CGU sans TVA), arrondi au franc sans dérive, agrégation de pièce, ventilation TVA par taux, statut de règlement (payée / partielle / en retard / trop-perçu), transitions du cycle de vie.

`npm run build` — build de production réussi, **53 routes**.

Parcours vérifié dans le navigateur, de bout en bout : facture partiellement réglée (reste 3 000 000, 10 j de retard) → saisie d'un encaissement en trésorerie → **la facture passe seule à « Payée », reste à payer 0** sans aucune saisie de « réglé ». Document PDF facture conforme (en-tête FLOW NRG, NINEA/RCCM, mention CGU, pied légal). Tableau de bord financier cohérent (trésorerie 14,0 M, soldes par compte réconciliés).

### Décisions techniques (phase 2)

- **Une seule table pour toutes les pièces de vente.** Elles partagent la même structure et s'enchaînent ; c'est le modèle du classeur de gestion existant. `pieceSourceId` chaîne la filiation, `type` porte le sens.
- **Montants figés à l'émission.** Un changement de prix du catalogue ne modifie jamais une pièce déjà émise (snapshot des lignes et des totaux).
- **Le règlement est dérivé, jamais saisi.** `recalculerReglementFacture` recalcule le reste à payer à partir des mouvements non annulés et des avoirs. C'est la règle anti-double-saisie du cahier des charges, appliquée au code.
- **PDF sans bibliothèque.** Page HTML optimisée pour l'impression (`@media print`, `@page A4`), que le navigateur enregistre en PDF. Fonctionne hors ligne, rendu contrôlé, aucune dépendance native.
- **Séparation des tâches outillée.** L'émetteur d'un devis ne peut pas le valider ; le saisisseur d'une dépense ne peut pas l'approuver (sauf super administrateur, tracé).

### Anomalies rencontrées et corrigées

1. **Exports non-async dans un fichier `"use server"`** (ré-exports de `lireSession`, `controleSeparationDesTaches`) : interdits par React. Retirés, imports directs à la place.
2. **`onDelete: Restrict` sur `PieceVente.clientId` / `Mouvement.compteId`** : le purge des données de démo échouait (tiers encore référencés par des factures). Purge réordonnée — pièces et mouvements supprimés avant les tiers et comptes.
3. **Collision de nom dans le seed** (`const numero = await numero(...)` masquait le helper) : variable locale renommée `num`.
4. **Typage de `lignesAvecTotaux`** : la ligne parsée est plus riche que `LigneSaisie` ; typée sur `LigneVenteSaisie` plutôt que par des casts.

### Points à valider par un tiers (inchangés et renforcés)

- **Régime fiscal** : la démo tourne en CGU (sans TVA). Le moteur gère le régime réel (TVA par ligne, ventilation par taux au pied de facture), mais le régime applicable et la facturation électronique doivent être confirmés par un expert-comptable avant émission réelle.
- **Numérotation des factures** : séquence continue sans trou (testée), format `FAC-ANNEE-NNNN`. À confirmer avec le comptable.

---

## Phase 2 — Complément Achats · livré le 2026-11-28

Le régime reste **CGU** (sans TVA), confirmé par le gérant.

### Fonctionnalités réalisées

| Domaine | Détail |
|---|---|
| Pièces d'achat | Modèle unique `PieceAchat` (demande d'achat, commande fournisseur, facture fournisseur) + lignes, chaînées par `pieceSourceId` |
| Demande d'achat | Saisie de lignes depuis le catalogue (au coût standard), circuit d'approbation avec **séparation des tâches** (approbateur ≠ demandeur) |
| Commande fournisseur | Transformation d'une demande approuvée, choix du fournisseur, confirmation, **réception** (date) |
| Facture fournisseur | Enregistrée depuis la commande (N° et échéance du fournisseur), **paiement par la règle anti-double-saisie** — le payé se calcule depuis les mouvements de sortie, le statut se met à jour seul |
| Rentabilité réelle par projet | Carte sur la fiche projet : produit facturé HT, encaissé, **coûts réels imputés** (dépenses + factures fournisseurs), marge réelle — opposés à la marge prévisionnelle |

### Tests exécutés

`npm test` — **93 tests, 6 fichiers, tous au vert** (11 ajoutés pour les achats : cycle de vie demande → commande → réception → facture, statut de paiement fournisseur).

`npm run build` — build de production réussi, **61 routes**.

Parcours vérifié dans le navigateur : facture fournisseur partiellement payée (reste 2 300 000) → paiement du solde en trésorerie → **la facture passe seule à « Payée », reste 0**. La carte « Rentabilité réelle » du projet affiche bien le coût réel remonté depuis la facture fournisseur imputée.

### Décisions techniques

- **Modèle d'achat symétrique du modèle de vente** : même approche (table unique, filiation, montants figés), même règle anti-double-saisie appliquée au décaissement (`recalculerPaiementFacture`).
- **Réception simplifiée** : un statut + une date sur la commande, pas de réception partielle par ligne (cela relèvera du module Stocks, phase 4).
- **Dépenses et achats cohabitent** : la dépense directe (sans bon de commande) reste le chemin court ; le circuit d'achat complet sert les engagements qui passent par une demande et une commande.

---

## Phase 3 — Projets et opérations · livrée le 2026-11-28

Régime **CGU** (sans TVA).

### Fonctionnalités réalisées

| Domaine | Détail |
|---|---|
| Activités et jalons | Décomposition d'un projet en tâches et jalons, avec responsable, site, échéances, statut. **L'avancement du projet se calcule automatiquement** comme la moyenne de ses activités |
| Ordres de travail | Interventions terrain rattachées à un projet et un site, assignées à un collaborateur ; cycle planifié → en cours → réalisé (avec **rapport d'intervention** et heures) → clôturé. Liste globale + liste par projet |
| PV de réception multisites | Un PV couvre plusieurs sites, chacun avec son avis (accepté / avec réserve / refusé). **Gestion des réserves** (gravité, levée). La signature fige le PV et **répercute l'avis sur le statut de chaque site du projet** (réceptionné / réserve). PDF A4 avec blocs de signature |
| Onglets projet | La fiche projet gagne des onglets : Aperçu, Activités, Ordres de travail, Réceptions, avec compteurs |

La chaîne intégrée du cahier des charges est bouclée : proforma → commande → **projet → exécution (OT) → PV de réception** → facture → encaissement.

### Tests exécutés

`npm test` — **104 tests, 7 fichiers, tous au vert** (11 ajoutés : avancement projet déduit des activités, cycle de vie des OT avec rapport obligatoire, statut d'un PV et répercussion sur les sites).

`npm run build` — build de production réussi, **69 routes**.

Parcours vérifié dans le navigateur : projet génie civil avec 4 activités (avancement calculé à 80 %), 3 ordres de travail, et un PV multisites signé avec réserve → **le site concerné passe en « Réserve », l'autre en « Réceptionné »** ; levée de la réserve tracée ; PDF du PV conforme (sites, réserves, signatures).

### Décisions techniques

- **Avancement du projet dérivé des activités.** Dès qu'un projet a des activités, son avancement est la moyenne des leurs (recalculé à chaque changement). Sans activité, la valeur saisie à la main est conservée.
- **PV multisites, pas un PV par site.** Un seul PV couvre plusieurs sites avec un avis par site ; c'est le document réel remis au client. La signature propage chaque avis au `ProjetSite` correspondant.
- **Onglets par sous-routes** plutôt qu'un seul écran géant : `/projets/[id]`, `/activites`, `/ot`, `/pv`, chacun focalisé, reliés par une barre d'onglets partagée.
- **Responsables référencés par id de collaborateur** (champ libre), sans relation formelle, pour ne pas alourdir le modèle Collaborateur — résolus en un lot via `nomsCollaborateurs`.

---

## Phase 4 — RH, QHSE et stocks · livrée le 2026-11-28

Régime **CGU**. Choix du gérant : **pas de valorisation au coût horaire** — les feuilles de temps
restent un outil de suivi de charge, et la rentabilité d'un projet continue de s'appuyer sur ses
coûts par projet (dépenses + factures fournisseurs).

### Fonctionnalités réalisées

| Module | Détail |
|---|---|
| RH — Absences | Demandes de congés / maladie / absence avec circuit d'approbation ; nombre de jours ouvrés calculé automatiquement |
| RH — Feuilles de temps | Suivi du temps passé par projet (jours), **sans conversion en coût**. Totaux et filtres par collaborateur / projet |
| RH — Habilitations | Habilitations, compétences, formations et EPI par collaborateur, avec alertes d'expiration (60 j) remontées sur le tableau de bord RH et la fiche collaborateur |
| QHSE — Incidents | Accidents, presqu'accidents, situations dangereuses et non-conformités ; gravité, arrêt de travail, cycle déclaré → en analyse → traité → clôturé |
| QHSE — Risques | Registre coté **probabilité × gravité = criticité**, hiérarchisé, avec niveaux (faible → majeur) et statut |
| QHSE — Plans d'actions | Actions correctives rattachées à un incident ou un risque, responsable, échéance, alertes de retard |
| Stocks — Articles & magasins | Catalogue d'articles (seuil mini, prix moyen pondéré), magasins (dépôt / véhicule / chantier) |
| Stocks — Mouvements | Entrées, sorties, transferts, ajustements ; stock calculé par article et magasin, contrôle anti-négatif, PMP mis à jour à l'entrée, alertes de seuil |

Chaque module a son tableau de bord (indicateurs + alertes) et ses onglets. La fiche collaborateur
intègre désormais les habilitations, le temps et les absences.

### Tests exécutés

`npm test` — **115 tests, 8 fichiers, tous au vert** (11 ajoutés : jours ouvrés, état des
habilitations, criticité et actions QHSE, mouvements de stock, prix moyen pondéré, alertes de seuil).

`npm run build` — build de production réussi, **82 routes**.

Parcours vérifiés dans le navigateur : tableau de bord QHSE (en profil QHSE, RBAC vérifié — navigation réduite à ses modules) ; registre des risques trié par criticité ; entrée de stock qui relève le niveau au-dessus du seuil et met à jour le prix moyen ; feuilles de temps affichant le total de charge sans montant.

### Décisions techniques

- **Pas de coût horaire.** Conformément au choix du gérant, les feuilles de temps ne portent aucune valorisation ; le coût horaire du collaborateur n'alimente pas le coût projet. La page le rappelle explicitement.
- **Rattachements QHSE par id simple.** Incidents et risques référencent site / projet / collaborateur par id indexé (résolu en libellé côté applicatif), pour ne pas alourdir les modèles existants de relations inverses.
- **Stock calculé, jamais stocké.** Le niveau d'un article par magasin est la somme signée de ses mouvements non annulés ; aucune colonne « stock » à tenir à jour, donc aucune dérive possible.
- **Prix moyen pondéré** recalculé à chaque entrée valorisée, sur le stock lu avant l'écriture.
- **Sortie de stock vers un projet** tracée pour mémoire, non convertie en coût projet (cohérent avec le choix ci-dessus).

### Anomalies rencontrées et corrigées

1. **Prix moyen pondéré faussé** : le stock « avant » était lu hors transaction (après l'insertion du mouvement), donnant un PMP égal au prix d'entrée. Corrigé : lecture du stock avant l'écriture.
2. **Purge bloquée (P2003)** : un mouvement de stock créé hors démo (par l'admin lors d'un test) empêchait la suppression de l'article. Purge revue pour vider les mouvements des articles/magasins de démo quel qu'en soit l'auteur.

---

## Phase 5 — Consolidation · incrément 1 : exports CSV/PDF · livré le 2026-11-29

Premier chantier de la consolidation : exporter **toutes les listes de l'ERP** en CSV (pour le
tableur) et en PDF (pour l'impression), sans aucune dépendance nouvelle.

### Fonctionnalités réalisées

| Domaine | Détail |
|---|---|
| Export CSV | Route générique `/api/export/[entite]` : séparateur `;` et **BOM UTF-8** (ouverture propre dans Excel en locale française, accents compris), échappement RFC-4180, montants en **entiers bruts** sommables. La permission de l'écran est exigée, l'export est **tracé au journal d'audit**. |
| Export PDF | Page `/impression/liste/[entite]` en **A4 paysage**, enregistrée en PDF par le navigateur — même choix que les documents de vente, zéro bibliothèque. |
| Bouton « Exporter » | Menu CSV / PDF sur chaque liste, qui **reprend les filtres d'URL courants** : l'export porte sur toute la liste filtrée affichée, pas seulement la page visible. |
| Portée | **24 listes** : tiers, sites, prestations, équipements, collaborateurs, devis, commandes et factures clients, demandes / commandes / factures fournisseurs, dépenses, trésorerie, projets, documents, journal d'audit, absences, feuilles de temps, incidents, risques, articles, mouvements de stock, magasins, ordres de travail. |

### Tests exécutés

`npm test` — **124 tests, 9 fichiers, tous au vert** (9 ajoutés : moteur CSV — BOM, séparateur,
échappement RFC-4180, cellules vides, nom de fichier horodaté et translittéré).

`npm run build` — build de production réussi, avec **deux routes ajoutées**
(`/api/export/[entite]`, `/impression/liste/[entite]`).

Parcours vérifié dans le navigateur : **24/24 listes** exportées en CSV (HTTP 200, en-têtes
corrects, **filtres de l'écran appliqués** — ex. `?nature=CLIENT`, `?categorie=EPI`, montants
entiers, dates jj/mm/aaaa), **404** sur une entité inconnue, pages PDF conformes (en-tête société,
lignes alternées, colonnes numériques alignées), et **coût horaire absent du fichier** pour un
profil sans la permission `collaborateur.modifier`.

### Décisions techniques

- **Registre d'export unique.** Chaque entité est décrite une fois — `{ permission, colonnes,
  chargement }` dans `src/lib/exports/registre.ts`. Ajouter une liste, c'est ajouter une entrée.
- **Zéro divergence écran / export.** Le `where` + le tri de chaque liste vivent dans un
  constructeur `requete*` partagé (`src/lib/exports/requetes.ts`), importé **à la fois par la page
  et par l'export**. Impossible que le fichier téléchargé et le tableau affiché montrent des lignes
  différentes.
- **CSV pensé pour le tableur FR.** Séparateur point-virgule + BOM UTF-8 ; les montants sortent en
  entiers bruts (sommables dans Excel), jamais formatés avec séparateurs de milliers.
- **PDF sans bibliothèque.** Page HTML A4 paysage imprimée par le navigateur, cohérent avec le choix
  déjà retenu pour les devis et factures.
- **Permissions et confidentialité respectées.** L'export exige la même permission que l'écran, une
  donnée sensible (coût horaire) n'entre dans le fichier que si le profil y a droit, et chaque
  export laisse une trace `EXPORT` au journal d'audit.
- **Noms résolus.** Incidents, risques et ordres de travail référencent site / collaborateur par id
  simple ; l'export résout les libellés via les helpers de `src/lib/noms.ts`, comme les écrans.

### Anomalies rencontrées et corrigées

1. **Inférence générique du registre** : le type de ligne retombait sur `object` (les colonnes et le
   chargement se disputaient l'inférence). Résolu en passant `charger` **avant** `colonnes`
   (arguments positionnels), pour figer le type depuis le payload Prisma avant le typage des colonnes.
2. **Collision `.next` entre `dev` et `build`** : lancer `npm run build` pendant qu'un `next dev`
   tourne corrompt le dossier `.next` partagé (`Cannot find module ./vendor-chunks/...`). Build et
   dev ne doivent pas s'exécuter en parallèle sur le même `.next` ; un `rm -rf .next` + relance
   répare.

---

## Phase 5 — Consolidation · incrément 2 : reporting avancé · livré le 2026-11-29

Deuxième chantier de la consolidation : un module **Rapports** dédié et ses premiers tableaux de
bord analytiques — qui amènent les **premiers graphiques** de l'application (recharts, jusque-là
dépendance présente mais inutilisée).

### Fonctionnalités réalisées

| Domaine | Détail |
|---|---|
| Module Rapports | Nouveau module RBAC `rapports` + permission `rapport` (lire / exporter), accordé à Direction, Finance, Chef de projet et Commercial. Entrée de navigation « Rapports » et page d'index listant les rapports disponibles. |
| Rapport projets | Marge prévisionnelle contre marge réelle par projet, carnet en cours, avancement moyen, répartition par métier et par statut, tableau prévu / réel / écart. |
| Rapport financier | CA facturé, encaissé et décaissé sur douze mois (courbes), trésorerie, **créances par ancienneté** (aging) et principaux clients. |
| Rapport commercial | **Entonnoir** devis → commande → facture, taux d'acceptation et de facturation, pipeline mensuel, devis par statut, top clients. Activité des douze derniers mois. |
| Graphiques | Premiers graphiques de l'app : courbes, barres, donut et entonnoir (recharts), lisibles en thème clair comme sombre, montants en F CFA. |

### Tests exécutés

`npm test` — **124 tests, tous au vert** (inchangé : le reporting est de la lecture agrégée, couverte
par les moteurs commercial / achats / opérations déjà testés).

`npm run build` — build de production réussi, **quatre routes ajoutées** (`/rapports`,
`/rapports/projets`, `/rapports/finances`, `/rapports/commercial`).

Parcours vérifié dans le navigateur : les trois rapports rendus (KPI, graphiques recharts, tableaux),
RBAC vérifié (le module et la permission ouvrent l'accès), sur les données réelles de la démo —
carnet 98,8 M, CA facturé 8,9 M, encaissé 5,9 M (66 %), créances 3,0 M, entonnoir devis → factures.

### Décisions techniques

- **Un module Rapports, pas des pages éparses.** Un module RBAC dédié, activable et attribuable par
  rôle comme les autres. Le catalogue et le seed (qui en garde sa propre copie) ont été mis à jour,
  puis `npm run db:seed` a inséré le module et la permission **sans toucher aux données de démo**
  (11 modules, 193 permissions).
- **Agrégations groupées, pas de N+1.** Le réel par projet et les séries mensuelles passent par des
  `groupBy` / `findMany` batchés puis un repli en mémoire — jamais une requête par ligne.
- **Réel aligné sur la fiche projet.** Mêmes règles que `rentabilite.ts` (factures HT − avoirs face
  aux dépenses approuvées/payées + factures fournisseurs), pour que le rapport et la fiche ne se
  contredisent jamais.
- **recharts introduit proprement.** Des composants client dédiés, nourris de données déjà agrégées
  côté serveur ; couleurs choisies pour rester lisibles sur les deux thèmes.
- **Fenêtre « douze derniers mois »** pour le financier et le commercial : une période glissante
  cohérente entre les KPI, les courbes et les répartitions.

### Anomalies rencontrées et corrigées

1. **Fonction passée d'un composant serveur à un composant client.** Un formateur d'infobulle passé
   en prop à un graphique recharts (client) lève « Functions cannot be passed directly to Client
   Components ». Repéré par un 500 au premier chargement, remplacé par un prop sérialisable
   (`suffixe`).

---

## Phase 5 — Consolidation · incrément 3 : export des rapports et revue perf/sécurité · livré le 2026-11-29

Deux chantiers courts : rendre les rapports exportables, et passer une revue de performance et de
sécurité sur l'ensemble de l'application.

### Export des rapports

| Domaine | Détail |
|---|---|
| Export CSV des rapports | Route `/api/rapports/[rapport]` : chaque rapport exporte son tableau principal — projets (détail prévu / réel par projet), finances et commercial (séries mensuelles sur douze mois). Réutilise le moteur CSV des listes (BOM, séparateur `;`, échappement RFC-4180). |
| Verrou | Permission `rapport.exporter` **plus** la permission métier qui ouvre déjà le rapport (`projet.lire`, `facture.lire` + `mouvement.lire`, `devis.lire`). Export tracé au journal d'audit, 404 sur un rapport inconnu. |
| Bouton | « Exporter (CSV) » sur chaque page de rapport (simple lien de téléchargement, aucun JavaScript client), visible seulement avec `rapport.exporter`. |

### Revue de performance et de sécurité

**Constat : base déjà saine.** Le schéma est largement indexé (statut, type, clientId, projetId,
date, siteId…), les rapports agrègent par `groupBy` batchés (pas de N+1), les listes paginent. Côté
sécurité : cookie de session `httpOnly` + `sameSite=lax` + `secure` en production, hachage scrypt,
blocage après cinq échecs, double verrou RBAC, journal d'audit, et recherche transverse filtrée par
permission (aucune suggestion ne fuit une donnée non autorisée). **Les 17 fichiers d'actions serveur
sont tous gardés** (91 contrôles `exigerPermissionAction`), et les routes API (`documents`, `export`,
`rapports`, `recherche`) sont toutes verrouillées.

**Correctifs appliqués :**

- **Trois index manquants** (migration `perf_indexes_securite`) : `pieceSourceId` sur `piece_vente`
  et `piece_achat` — utilisé par le `groupBy` des avoirs du rapport financier et par la filiation
  devis → commande → facture ; `statut` sur `risque`, filtré dans la liste.
- **En-têtes HTTP de sécurité** : **HSTS** (`max-age` deux ans, actif dès que l'app est servie en
  HTTPS) et une **CSP ciblée** (`object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'`) qui verrouille les vecteurs sûrs sans toucher aux scripts et styles
  injectés en ligne par Next — aucun risque de casse, vérifié (connexion et rapports fonctionnels,
  aucune violation CSP).

### Tests exécutés

`npm test` — **124 tests, tous au vert**. `npm run build` — build de production réussi. Migration
`perf_indexes_securite` appliquée (SQL = exactement les trois index). En-têtes confirmés via `curl`.

---

## Phase 5 — Consolidation · incrément 4 : revue fonctionnelle (corrections terrain) · livré le 2026-11-29

Passe de revue menée écran par écran par la direction FLOW NRG : chaque remarque a été corrigée puis
vérifiée dans le navigateur. Sept chantiers, des formulaires aux documents imprimables, pour coller
aux usages réels (Sénégal) et aux attentes du terrain.

### Corrections réalisées

| Domaine | Détail |
|---|---|
| Stocks — formulaires | Les formulaires de création d'un **article** et d'un **magasin** s'affichent désormais en pleine largeur, en ligne, comme celui des mouvements (fin du panneau flottant en haut à droite). |
| Équipements — maintenance QHSE | La maintenance et le calibrage passent par une **fiche de maintenance** : déclaration → compte rendu → validation. Le remplissage **et** la validation pilotent le statut de l'équipement (passage « en maintenance », puis **retour au statut d'avant** une fois validé, avec report de la prochaine échéance) ; un équipement non conforme passe hors service. En secours, la modification manuelle du statut est conservée mais **réservée au super administrateur**. Nouveau modèle `MaintenanceEquipement`, permission `equipement.valider`. |
| Tiers — identité | **E-mail** et **personne à contacter** rendus obligatoires. Déclinaison des **formes juridiques du Sénégal** (14 formes, du particulier à la SA / SAS / GIE / ONG…) ; selon la forme, **NINEA et/ou RCCM deviennent obligatoires**, en conservant les formats attendus (suffixe d'établissement du NINEA compris). Le contact principal est créé / mis à jour avec le tiers. |
| Sites — appartenance | Nouveau champ **Appartenance** (site propre FLOW NRG ou site d'un client). Un site qui n'appartient pas à FLOW NRG **doit** être rattaché à un client, et à **un seul** (garanti par le modèle). Reprise des données : les sites existants sans client sont marqués « propres ». |
| RH — rémunération | Passage du **coût horaire au salaire mensuel brut** (usage du Sénégal) partout : fiche, liste, export. |
| RH — coordonnées | **E-mail, téléphone (format sénégalais) et adresse** obligatoires pour tout employé. |
| RH — dossier d'employé | **Dossier administratif** complet : état civil (naissance, nationalité, CNI), situation familiale et enfants, social / paie (IPRES-CSS, banque, RIB), personne à prévenir ; plus un volet **« Pièces du dossier »** (téléversement, archivage) directement sur la fiche. Les informations sensibles (salaire, paie, social) restent derrière le même verrou que les coûts. |
| Ordres de travail — journal des activités | Nouveau **journal d'intervention** pour consigner **toutes les activités réalisées par les équipes, quel qu'en soit le type** (8 types : installation, maintenance, dépannage, mise en service, mesures, déplacement, réunion, autre) — avec intervenant, date, durée, détails et **total des heures**, en complément du compte rendu global. Nouveau modèle `ActiviteIntervention`. |
| Impressions devis / facture | **Logo FLOWNRG** en en-tête (à la place du nom en texte) ; **pied de page et mention légale CGU collés en bas** de la feuille A4 ; la **facture n'affiche plus le statut de paiement** (ligne « Reste à payer » retirée du document) ; mention CGU resserrée (« …(CGU). ») ; **colonnes Quantité et Unité séparées**. |

### Migrations appliquées

- `maintenance_equipement` — table `maintenance_equipement` + relation sur l'équipement.
- `site_appartenance` — colonne `appartenance` sur le site, reprise des sites sans client en « propres ».
- `collaborateur_salaire_dossier` — renommage `coutHoraire` → `salaire` (**données conservées** via
  `RENAME COLUMN`) et ajout des champs du dossier administratif.
- `activite_intervention_ot` — table `activite_intervention` (journal des ordres de travail).

### Tests exécutés

`npm test` — **139 tests, tous au vert** (+15 depuis l'incrément 3 : NINEA/RCCM conditionnels et
contacts obligatoires des tiers, appartenance des sites, coordonnées et salaire des collaborateurs,
schéma du journal d'activités des OT). `npm run build` — build de production réussi à chaque chantier.
Chaque correction vérifiée dans le navigateur : formulaires de stock, cycle complet de maintenance
d'un équipement (déclaration → validation → retour au statut d'avant), rejets serveur des champs
obligatoires (tiers, sites, collaborateurs), ajout / suppression d'une activité sur un OT, rendu des
deux documents imprimables.

### Décisions techniques

- **La fiche pilote le statut, le manuel reste un secours.** Pour la maintenance des équipements, le
  chemin normal est la fiche ; la modification manuelle du statut est conservée mais réservée au super
  administrateur, pour les cas d'exception.
- **Obligations portées par Zod, colonnes laissées nullables.** Les champs rendus obligatoires
  (e-mail, téléphone, adresse…) le sont au niveau du schéma et du formulaire, sans rendre les colonnes
  non-nullables : les données de démo existantes restent valides et la règle s'applique à toute saisie.
- **Salaire, pas coût horaire.** Le coût horaire ne servait qu'à l'affichage (aucune valorisation ne
  s'y appuyait) : le renommage en salaire mensuel est sans effet de bord, la valeur des lignes
  existantes étant conservée par un `RENAME COLUMN`.
- **Documents imprimables : seul le PDF change.** Le suivi interne des encaissements (écran facture)
  est inchangé ; seul le document imprimé ne montre plus le reste à payer. Pied et mention CGU ancrés
  en bas par un conteneur flex (`margin-top: auto`), feuille à pleine hauteur A4.

---

## Phase 6 — Audit indépendant & remédiation Grade S · 2026-11-30

Un **audit indépendant** (dossier `audit/`, 11 documents : synthèse, scorecard, périmètre,
module par module, sécurité, workflows, preuves, roadmap, grille d'acceptation, certification)
a d'abord évalué le produit **sans modifier le code métier** : **Grade C — 68,9/100**, aucune
anomalie P0/P1, mais la qualité « démontrée » bridée par l'absence de tests probants. Douze
anomalies ont été consignées (AUD-001→012). Une **remédiation en quatre vagues** a suivi, à la
demande du client, portant le produit de **C 68,9 à S 95,3**.

### Vague 1 — Risques ciblés *(→ B 71,9)*
- **AUD-001** séparation des tâches centralisée sur un helper unique (`controleSeparationDesTaches`),
  étendue à l'émission de facture ; exemption devis documentée.
- **AUD-002** `FLOWRUN_SESSION_SECRET` obligatoire hors développement (démarrage refusé sinon).
- **AUD-003** `zod` monté en 4.6.7 — plus aucune vulnérabilité *high/critical* en dépendance runtime.
- **AUD-004** pièces de dossier RH réservées au droit RH + plancher de confidentialité C2.

### Vague 2 — Fiabilisation par les tests *(→ A 86,7)*
- **Base SQLite de test isolée** (global-setup Vitest, jamais la base de développement).
- **Tests d'intégration des 5 chaînes métier** (commercial, achats, projet/rentabilité, QHSE, stock).
- **AUD-007** concurrence : WAL + `busy_timeout` dans `prisma.ts` ; 40 numérotations parallèles sans
  doublon ni trou ; idempotence du recalcul de règlement.
- **Test négatif API** (401/403) et **suite E2E navigateur** (Playwright + Chromium) ; **CI**
  `.github/workflows/ci.yml`. **AUD-005 levé.**

### Vague 3 — Excellence *(→ A 90,9)*
- **AUD-008** documentation de gouvernance : `docs/ARCHITECTURE.md`, `SCHEMA.md`, `PERMISSIONS.md`
  (**matrice générée** depuis le catalogue par `scripts/generer-permissions.ts`),
  `RUNBOOK_SAUVEGARDE.md`, `PERFORMANCE.md`.
- **AUD-009** source unique du catalogue : le seed importe `src/lib/catalogue.ts` (plus de copie locale).
- **AUD-006** throttle par IP + égalisation du temps de réponse (anti-énumération) ; **AUD-010** CSP
  par nonce (`src/middleware.ts`) ; **AUD-011** validation des téléversements par *magic bytes*.
- **Performance** objectivée : banc `scripts/benchmark.ts`, p95 < 10 ms à 5 000 pièces.

### Vague 4 — Certification interne *(→ S 95,3)*
- **Couverture par module** (export câblé pour chaque entité + cycles référentiels/RH/maintenance) et
  tests d'**atomicité / absence d'orphelins**.
- **Audit d'accessibilité** axe-core (WCAG 2.1 AA) : il a **révélé** des contrastes insuffisants
  (**AUD-012**), corrigés dans la foulée (jetons `--texte-faible`, `--barre-laterale-titre`,
  `--accent-contraste`, alphas de barre latérale) → 0 violation serious/critical.
- **Re-contrôle complet** `02`–`07` : `tsc` 0, **191 tests** + **10 E2E** verts, **build de production
  réussi** (middleware CSP compilé), `npm audit` sans vulnérabilité runtime exploitable.

### Tests exécutés
`npx vitest run` — **191 tests verts** (139 → +52 : intégration des 5 chaînes, concurrence, couverture
par module, atomicité/orphelins, durcissements). `npx playwright test` — **10 E2E verts** (connexion,
navigation, parcours négatifs, accessibilité). `npx tsc --noEmit` — 0 erreur. `npm run build` — réussi.

### Décisions techniques
- **Le Grade S est prouvé, jamais présumé.** Chaque note du scorecard est adossée à une preuve
  réexécutable ; le score **95,3** et les **0 condition éliminatoire** sont recalculés dans
  `audit/10_CERTIFICATION_GRADE_S.md`. La **prononciation formelle** reste subordonnée au
  **contreseing d'un réviseur indépendant** (seule étape restante, humaine).
- **Valorisation temps→coût hors périmètre, assumée.** Le modèle porte un salaire mensuel, pas un coût
  horaire ; le temps saisi n'est pas réimputé au coût projet (documenté et prouvé par test).
- **CSP assouplie en développement.** Nonce + `strict-dynamic` en production ; politique relâchée en
  dev pour ne pas casser le rechargement à chaud. Rendu validé par l'E2E.
- **Vulnérabilités résiduelles = outillage de build.** Les *high* restantes de `npm audit` concernent
  la CLI Prisma et postcss (build), non embarqués dans l'application servie.

> **Note de versionnement :** le projet n'est pas (encore) un dépôt git — aucun commit n'a été réalisé
> pour cette phase. Les livrables sont les fichiers du dépôt de travail et le dossier `audit/`.

---

## Priorités suivantes

### Phase 5 — Consolidation (suite)
Exports CSV/PDF, reporting avancé, export des rapports, revue perf/sécurité et **revue fonctionnelle
terrain** (incrément 4) **livrés**. Restent : optimisation UX et préparation du déploiement (migration
**PostgreSQL**, sauvegardes planifiées). Compléments possibles : inventaires de stock complets,
organigramme RH, documentation qualité ISO 9001.
