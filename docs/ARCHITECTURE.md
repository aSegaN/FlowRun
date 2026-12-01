# ARCHITECTURE — FlowRun / FlowNRG ERP

Document de gouvernance technique (AUD-008). Décrit la structure du logiciel, les
conventions et les points de contrôle. À tenir à jour à chaque évolution
structurante.

## 1. Vue d'ensemble

FlowRun est un **ERP monolithique modulaire** pour FLOW NRG (télécom / énergie,
Sénégal), bâti sur **Next.js 15 (App Router)**, **React 19**, **TypeScript strict**,
**Prisma 6 + SQLite** et **Tailwind v4**. Déploiement **local mono-instance** ;
SQLite conservé volontairement (aucune migration PostgreSQL prévue).

Principe directeur : **la logique métier est pure et isolée dans `src/lib`**, donc
testable sans base ni requête HTTP ; les **Server Actions** et **Server Components**
orchestrent l'accès base + les gardes ; **tout contrôle d'accès se fait côté serveur**.

## 2. Modules fonctionnels

11 modules : `administration`, `referentiels`, `documents`, `commercial`, `achats`,
`finances`, `rapports`, `projets`, `rh`, `qhse`, `stocks`. Chaque module est
activable et porte des dépendances (voir `src/lib/catalogue.ts`, source unique).

## 3. Arborescence

```
src/
  app/
    (app)/                 Pages applicatives (layout gardé par exigerSession)
      <module>/            Une route par module ; actions.ts = Server Actions
    connexion/             Authentification (hors layout gardé)
    api/documents/[id]/    Service de fichiers (seule route API ; gardée)
    actions-auth.ts        Connexion / déconnexion / changement de mot de passe
    layout.tsx             Layout racine (nonce CSP, thème)
  components/              UI (coque, design system, formulaires)
  lib/                     LOGIQUE MÉTIER PURE + accès données
    catalogue.ts           Source unique RBAC (modules, ressources, rôles)
    autorisation.ts        peut(), exigerPermission(Action), séparation des tâches
    session.ts             Sessions (jeton haché + pepper), lireSession()
    mdp.ts                 scrypt, empreinte de jeton, secret de session
    anti-bruteforce.ts     Limitation par IP (AUD-006)
    ventes.ts / achats.ts  Moteurs commerciaux (calculs, cycles de vie)
    numerotation.ts        Séquences fiscales sans trou (transactionnelles)
    reglement.ts / paiement-achat.ts  Règlement recalculé depuis les mouvements
    rentabilite.ts         Coût réel projet (dépenses + factures fournisseurs)
    stockage.ts            Upload durci (allowlist + magic bytes)
    sauvegarde.ts          VACUUM INTO + restauration réversible
    prisma.ts              Client Prisma + PRAGMA WAL/busy_timeout (AUD-007)
  middleware.ts            CSP par nonce (AUD-010)
prisma/
  schema.prisma            43 modèles ; voir docs/SCHEMA.md
  seed.ts                  Semis idempotent ; importe le catalogue (source unique)
tests/
  *.test.ts                Unitaires + intégration (base SQLite isolée)
  e2e/                     Playwright (navigateur)
scripts/
  sauvegarde.ts            Sauvegarde CLI (cron)
  generer-permissions.ts   Génère docs/PERMISSIONS.md depuis le catalogue
```

## 4. Sécurité (points de contrôle)

- **Authentification** : mots de passe **scrypt** (N=2^15) ; jeton de session
  opaque 256 bits **haché SHA-256 + pepper** (`FLOWRUN_SESSION_SECRET`, obligatoire
  hors développement — AUD-002). Verrouillage compte (5 échecs / 15 min) **et** par
  IP (AUD-006) ; temps de réponse égalisé contre l'énumération.
- **RBAC double verrou** : `peut(session, "ressource.action")` vérifie (1) le module
  actif/non restreint, (2) la permission. ~98 points `exigerPermissionAction`
  côté serveur + les 4 gardes de la route API. Matrice : `docs/PERMISSIONS.md`.
- **Séparation des tâches** (AUD-001) : `controleSeparationDesTaches` (créateur ≠
  validateur) sur l'approbation d'achat et l'émission de facture ; exemption devis
  documentée ; super admin tracé.
- **Documents** : confidentialité C0→C3 ; pièces de dossier RH réservées au droit RH
  (AUD-004) ; service par permission, jamais en statique ; upload à **magic bytes**
  (AUD-011) ; `Content-Disposition: attachment` hors prévisualisation.
- **En-têtes** : `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy`, HSTS, **CSP par nonce** (AUD-010).

## 5. Intégrité des données

- Montants en **entiers F CFA** (XOF), arrondis maîtrisés à chaque étape (`ventes.ts`).
- **Numérotation transactionnelle** sans trou (`numerotation.ts`, `sequence.upsert`
  + `increment` dans la transaction de création).
- **Règlement jamais saisi** : recalculé depuis les mouvements non annulés
  (`reglement.ts`) ; plafond anti trop-perçu à l'encaissement.
- **SQLite durci** : WAL + `busy_timeout` (AUD-007) pour la concurrence.

## 6. Tests et CI

- **Unitaires + intégration** (Vitest, base SQLite isolée) : 5 chaînes métier,
  concurrence, test négatif API.
- **E2E navigateur** (Playwright + Chromium) : parcours nominaux et négatifs.
- **CI** : `.github/workflows/ci.yml` (typage → vitest → E2E).

## 7. Conventions

- Enumérations stockées en `String` contraintes par **Zod** côté applicatif (portable
  PostgreSQL sans migration de type).
- Dates **UTC**, affichage Africa/Dakar.
- Jamais de suppression physique d'une pièce émise : statut `ANNULE`/`ANNULEE` ou
  pièce inverse (avoir) ; `archiveLe` pour les référentiels.
- **Source unique RBAC** : `src/lib/catalogue.ts` (le seed et l'UI le consomment).
