# FlowRun — système de pilotage FLOW NRG

Application web de gestion d'entreprise pour **FLOW NRG** (NINEA 013563590 — RCCM SN.DKR.2026.A.46350).
Référentiels, projets multisites, documents, administration et RBAC. Phase 1 livrée.

---

## 1. Lancement local

```bash
npm install
```

```bash
npm run db:migrate
```

```bash
npm run db:seed -- --demo
```

```bash
npm run dev
```

L'application écoute sur **http://localhost:3100**.

**Comptes de départ** (à changer à la première connexion) :

| Compte | Adresse | Mot de passe | Profil |
|---|---|---|---|
| Administrateur | `admin@flownrg.sn` | `FlowRun-2026!Admin` | Super administrateur |
| Démonstration | `direction@demo.flownrg.sn` | `Demo-FlowRun-2026` | Direction générale |
| Démonstration | `finance@demo.flownrg.sn` | `Demo-FlowRun-2026` | Finance |
| Démonstration | `commercial@demo.flownrg.sn` | `Demo-FlowRun-2026` | Commercial |
| Démonstration | `projet@demo.flownrg.sn` | `Demo-FlowRun-2026` | Chef de projet |
| Démonstration | `terrain@demo.flownrg.sn` | `Demo-FlowRun-2026` | Opérations |
| Démonstration | `qhse@demo.flownrg.sn` | `Demo-FlowRun-2026` | QHSE |

Se connecter avec plusieurs profils est le moyen le plus rapide de voir le RBAC à l'œuvre :
la navigation et les écrans changent selon le rôle.

### Autres commandes

| Commande | Effet |
|---|---|
| `npm run build` | Build de production |
| `npm start` | Démarre le build de production |
| `npm test` | Suite de tests (124 tests) |
| `npm run typecheck` | Vérification TypeScript |
| `npm run db:studio` | Explorateur de base Prisma |
| `npm run sauvegarde` | Sauvegarde de la base vers Drive |
| `npm run db:seed -- --purge-demo` | Retire toutes les données de démonstration |

---

## 2. Où vivent les données

| Élément | Emplacement | Pourquoi |
|---|---|---|
| Code source | Dans Google Drive (ce dossier) | Versionné et sauvegardé par Drive |
| Base SQLite | `~/.flowrun-local/data/flowrun.db` | **Hors de Drive** : un fichier SQLite ouvert et synchronisé en continu peut être corrompu |
| Sauvegardes | `FlowRun/sauvegardes/` (dans Drive) | Fichiers fermés et cohérents, répliqués hors machine |
| Pièces jointes | `FlowRun/donnees/documents/` | Hors du dossier `public` : jamais servies en statique |
| `node_modules`, `.next` | Dans le dossier projet | Volumineux ; Drive les synchronise, ce qui ralentit — à exclure si Drive le permet |

La séparation base / sauvegardes est le point le plus important de l'installation : ne déplacez pas
`flowrun.db` dans Drive.

---

## 3. Architecture

**Monolithe modulaire**, pas de microservices.

- **Next.js 15.5** (App Router, Server Components, Server Actions) + **React 19** + **TypeScript** strict
- **Tailwind CSS v4**, design system maison dérivé de la charte de marque FLOW NRG
- **Recharts** pour les graphiques des rapports (courbes, barres, donut, entonnoir)
- **Prisma 6** + **SQLite** (modèle portable vers PostgreSQL)
- **Zod** pour la validation, **scrypt** (`node:crypto`) pour les mots de passe — aucune dépendance native
- **Vitest** pour les tests

Aucun service payant, aucune connexion externe requise : l'application tourne entièrement en local.

### Organisation

```
src/
  app/
    (app)/            écrans authentifiés (coque, navigation, modules)
    connexion/        authentification
    refus/            page d'accès refusé
    api/              recherche globale, service des pièces jointes
  components/
    ui/               design system (boutons, cartes, tableaux, champs…)
    coque/            barre latérale, barre supérieure, recherche
    marque/           logo et mot-symbole
  lib/
    catalogue.ts      source de vérité : modules, ressources, permissions, rôles
    autorisation.ts   contrôle d'accès serveur
    session.ts        sessions en base, cookie httpOnly
    mdp.ts            hachage scrypt
    numerotation.ts   séquences de pièces sans trou
    audit.ts          journal d'audit
    validation.ts     schémas Zod
prisma/
  schema.prisma       modèle de données
  seed.ts             socle + jeu de démonstration
```

### Décisions techniques

**Montants en entiers.** Le franc CFA n'a pas de subdivision utilisée. Les montants sont des
entiers : aucune erreur de virgule flottante possible sur un total de facture.

**Pas d'enum Prisma.** SQLite ne les supporte pas. Les énumérations sont des `String` contraints
par Zod — le schéma reste portable vers PostgreSQL sans migration de type.

**Deux verrous d'autorisation.** Chaque action vérifie (1) que le module est accessible au profil,
(2) que la permission `ressource.action` est portée. Masquer un bouton ne protège rien ; c'est
`src/lib/autorisation.ts` qui autorise, à chaque requête, côté serveur.

**Numéros attribués en transaction.** Le compteur n'avance que si la pièce est créée. Un échec ne
consomme aucun numéro — c'est la garantie de séquence sans trou exigée fiscalement.

**Archivage, jamais suppression.** Une pièce ou un tiers référencé est archivé, pas détruit.
L'historique reste complet.

---

## 4. Ce qui est livré (phase 1)

### Socle et sécurité
- Authentification par session en base, cookie `httpOnly`, empreinte du jeton seule stockée
- Hachage scrypt, blocage temporaire après 5 échecs, révocation des sessions à la désactivation
  d'un compte ou au changement de mot de passe
- **RBAC** : 9 rôles prédéfinis, 191 permissions sur 10 modules, rôles personnalisés
- **Activation des modules** : globale, et restriction ciblée par profil ; dépendances vérifiées
  dans les deux sens
- Séparation saisie / approbation / paiement intégrée au modèle de rôles
- **Journal d'audit** complet : connexions, échecs, créations, modifications, validations,
  annulations, accès refusés, paramétrages
- **Sauvegarde et restauration** (`VACUUM INTO`, copie de sécurité avant restauration)

### Référentiels
Clients, fournisseurs, partenaires et sous-traitants (avec contacts) · Sites · Catalogue de
prestations · Équipements · Collaborateurs — tous en CRUD complet avec recherche, filtres, tri,
pagination, archivage et historique.

### Projets et opérations
Projets multisites avec budget prévisionnel, marge calculée, statut par site. **Activités et
jalons** (l'avancement du projet est la moyenne de ses activités), **ordres de travail** avec
rapport d'intervention, **PV de réception multisites** avec gestion des réserves — la signature
d'un PV met à jour le statut de réception de chaque site. PDF A4 pour les PV. Fiche projet
organisée en onglets (Aperçu, Activités, Ordres de travail, Réceptions).

### Commercial et financier (phase 2)
Devis et proformas (saisie de lignes depuis le catalogue, totaux en direct, cycle de vie,
validation par un tiers) · chaîne **devis → commande → facture** sans ressaisie · facturation
totale ou par acompte · avoirs · documents PDF A4 (devis, factures) · comptes de trésorerie
(banque, caisse, mobile money) · journal unique des mouvements · **encaissements par la règle
anti-double-saisie** (le réglé se calcule, ne se saisit jamais) · dépenses et notes de frais avec
circuit approbation → paiement · tableau de bord financier (trésorerie, créances, encaissé,
soldes par compte).

### Achats (phase 2)
Circuit complet **demande d'achat → approbation (séparation des tâches) → commande fournisseur →
réception → facture fournisseur → paiement**. Le paiement passe par la trésorerie et solde la
facture automatiquement (même règle anti-double-saisie que les encaissements). **Rentabilité
réelle par projet** sur la fiche projet : produit facturé et coûts réellement imputés (dépenses +
factures fournisseurs), face à la marge prévisionnelle.

### RH, QHSE et stocks (phase 4)
**RH** : absences et congés avec approbation, **feuilles de temps par projet (sans valorisation au
coût horaire)**, habilitations et formations avec alertes d'expiration. **QHSE** : incidents
(accidents, presqu'accidents, situations dangereuses, non-conformités), registre des risques coté
par criticité (probabilité × gravité), plans d'actions correctives. **Stocks** : articles et
magasins, mouvements (entrée / sortie / transfert / ajustement), stock et valorisation calculés,
alertes de seuil.

### Documents
GED centralisée, rattachement aux tiers / sites / projets / collaborateurs, niveaux de
confidentialité C0–C3 de la charte FLOW NRG, service des fichiers sous contrôle de permission.

### Interface
Dashboard exécutif connecté aux données réelles · thèmes clair et sombre · responsive ·
recherche globale (⌘K) · navigation filtrée par droits · intégralement en français.

---

## 5. Limites connues, à traiter

- **Phase 5 en cours** : consolidation. **Exports CSV/PDF des listes** et **reporting avancé**
  livrés : toutes les listes de l'ERP s'exportent (bouton « Exporter » reprenant les filtres ; CSV
  pour Excel, PDF par le navigateur), et un module **Rapports** offre trois tableaux de bord
  analytiques (projets, financier, commercial) avec graphiques, eux-mêmes exportables en CSV. Une
  revue de performance et de sécurité a été passée (index, en-têtes HSTS/CSP). Restent à faire :
  optimisation UX et préparation du déploiement (migration PostgreSQL, sauvegardes planifiées).
  Compléments possibles : inventaires de stock complets, organigramme RH, documentation qualité
  ISO 9001.
- **Régime fiscal à faire valider.** Le paramétrage par défaut suppose la CGU, sans TVA. Le
  basculement en régime réel (TVA 18 %) est un seul réglage, et le moteur gère déjà la TVA par
  ligne et sa ventilation au pied de facture ; mais le régime applicable et les obligations de
  facturation électronique doivent être confirmés par un expert-comptable.
- **PDF par le navigateur.** Devis et factures sont des pages A4 que le navigateur enregistre en
  PDF (bouton « Imprimer / PDF »). Pas de génération serveur : zéro dépendance, fonctionne hors
  ligne.
- **Pas d'envoi d'e-mail.** Les mots de passe provisoires s'affichent une fois à l'écran et se
  remettent en main propre.
- **Recherche insensible à la casse mais pas aux accents** (limite de SQLite ; réglé à la
  migration PostgreSQL).
- **Données de démonstration** : toutes marquées `[DEMO]`, comptes en `@demo.flownrg.sn`.
  À retirer avant la mise en service réelle (`npm run db:seed -- --purge-demo`).

---

## 6. Tests

```bash
npm test
```

124 tests, 9 fichiers : sécurité (hachage, sessions), autorisation et catalogue de rôles,
numérotation des pièces, validation métier et formatage, moteur commercial, moteur achats, moteur
opérations (projets), moteurs RH / QHSE / stocks (jours ouvrés, criticité, prix moyen pondéré), et
moteur d'export CSV (BOM, séparateur, échappement RFC-4180).
