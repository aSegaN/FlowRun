# 01 — Périmètre, méthode et limites

## Objet
Audit indépendant de **FlowNRG ERP** visant à évaluer sa qualité réelle, identifier ses faiblesses et construire un plan vers le Grade S. L'audit **ne modifie pas** le code métier et n'exécute **que des opérations non destructives**.

## Périmètre technique

| Élément | Valeur (preuve) |
|---|---|
| Framework | Next.js **15.5.29** (App Router, Server Actions) |
| Runtime | React **19.1**, Node **v24.19** |
| ORM / base | Prisma **6.16.2** / **SQLite** (conservé volontairement) |
| Langage | TypeScript **5.7.3** (strict), Zod **3.25.76** |
| UI | Tailwind **4.1.14**, lucide-react, recharts 2.15 |
| Taille | **227** fichiers `.ts/.tsx`, **~30 822** lignes |
| Modèles de données | **43** modèles Prisma |
| Migrations | **10** (socle → activité intervention) |
| Actions serveur | **18** fichiers, **94** actions exportées, **98** gardes `exigerPermissionAction` |
| Routes API | **4** (`recherche`, `documents/[id]`, `export/[entite]`, `rapports/[rapport]`) |
| Tests | **139** tests unitaires (9 fichiers) |

## Contraintes impératives respectées
- ✅ Environnement **local** évalué dans son contexte réel.
- ✅ **SQLite conservé** — aucune imposition prématurée de PostgreSQL.
- ✅ **Aucune** migration PostgreSQL lancée.
- ✅ **Aucune** infrastructure de production installée.
- ✅ **Aucune** modification du code métier pendant l'audit.
- ✅ **Aucune** correction silencieuse, **aucune** suppression de fichier/historique.
- ✅ **Aucun** secret exposé dans les rapports.

## Référentiels d'évaluation (cadres, pas certification)
ISO/IEC 25010 · OWASP ASVS · OWASP Top 10 · NIST SSDF · ISO 27001 · ISO 9001 · SYSCOHADA révisé (fonctions financières). Ces cadres servent de grille ; **aucune certification n'est déclarée**.

## Méthode (par contrôle)
1. Définir le risque/exigence.
2. Identifier les composants concernés.
3. Examiner l'implémentation réelle (lecture de code).
4. Exécuter un test pertinent quand c'est non destructif (tests unitaires, build, `npm audit`, vérifs navigateur, requêtes en lecture).
5. Conserver la preuve (fichier:ligne, commande, résultat).
6. Évaluer conformité + gravité.
7. Définir une correction mesurable.

### Échelle de conformité utilisée
**Conforme vérifié** · **Partiellement conforme** · **Non conforme** · **Non testé / preuve insuffisante** · **Non applicable**.

## Opérations réellement exécutées (non destructives)
- `npx vitest run` → **139/139 verts** (preuve `07`).
- `npx tsc --noEmit` → **0 erreur** source (hors artefacts `.next` transitoires).
- `npm run build` → **succès** (build de production, sans déploiement).
- `npm audit` / `npm audit --json` → inventaire des vulnérabilités.
- Lecture de schéma, comptage d'index/contraintes/transactions.
- Vérifications navigateur ciblées (tableau de bord, écran Rôles, fiche facture/devis imprimable, formulaires) sur la base de **démonstration** locale — **aucune donnée réelle touchée**.

## Base de test / données
Les vérifications se sont appuyées sur la **base de démonstration** locale (marqueur `[DEMO]`, comptes de démo). Aucune donnée réelle n'a été lue ni modifiée. Les scénarios susceptibles d'écrire ont été limités à des cas d'échec de validation (aucune ligne créée) ou annulés après vérification.

## Couverture et confiance

| Dimension | Couverture | Confiance |
|---|---|---|
| Analyse statique (code, schéma, config) | **Élevée (~90 %)** | Élevée |
| Sécurité & RBAC (lecture + raisonnement) | Élevée | Élevée |
| Intégrité DB (schéma, transactions, numérotation) | Élevée | Élevée |
| Exécution fonctionnelle par module (parcours complets) | **Partielle (~40 %)** | Moyenne |
| Workflows intermodules exécutés de bout en bout | **Partielle** | Moyenne |
| Performance sous volume | Non mesurée | Faible |
| **Couverture d'audit globale estimée** | **~72 %** | Moyenne-élevée |

## Limites explicites (impact sur la confiance)
1. **Pas de suite E2E disponible** : l'audit ne peut s'appuyer sur aucun harnais d'exécution de parcours ; la conformité fonctionnelle est évaluée par **inspection** + exécutions ponctuelles, pas par couverture automatisée. → plafonne les domaines 4 et 5.
2. **Performance non chargée** : pas de test de volumétrie croissante ; l'appréciation repose sur la présence d'index/pagination, pas sur des mesures.
3. **SYSCOHADA / fiscalité sénégalaise** : la justesse des calculs est vérifiée ; la **conformité légale** (taux, retenues, mentions, déclarations) **requiert une validation par un expert-comptable** et n'est pas déclarée ici.
4. **Concurrence SQLite** non éprouvée sous charge parallèle (AUD-007).
5. Les rapports antérieurs du projet (journal d'avancement) n'ont **pas** été utilisés comme preuve de conformité sans vérification indépendante.

## Lecture des livrables
`00` synthèse · `01` (ce document) périmètre · `02` scorecard · `03` registre d'anomalies · `04` audit par module · `05` sécurité & intégrité · `06` validation des workflows · `07` preuves d'exécution · `08` roadmap Grade S · `09` grille d'acceptation Grade S.
