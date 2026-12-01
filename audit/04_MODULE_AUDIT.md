# 04 — Audit fonctionnel par module

Légende de conformité : **✅ Conforme vérifié** · **🟡 Partiellement conforme / non prouvé E2E** · **❌ Non conforme** · **⚪ Non testé** · **N/A**.

> Méthode : inspection du code (actions, schémas Zod, gardes de permission, modèle Prisma) + exécutions ponctuelles non destructives. En l'absence de suite E2E, la plupart des parcours complets sont **🟡 (codés et gardés, non prouvés automatiquement)**.

## Vue d'ensemble

| Module | Permissions RBAC | Validation Zod | Cycle de vie | Audit trail | Statut global |
|---|:---:|:---:|:---:|:---:|:---:|
| Administration | ✅ | ✅ | ✅ | ✅ | 🟡→✅ |
| Référentiels (tiers, sites, prestations) | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Équipements + maintenance | ✅ | ✅ | ✅ (vérifié) | ✅ | ✅ |
| Commercial (devis→facture) | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Finances / Trésorerie | ✅ | ✅ | ✅ | ✅ | 🟡→✅ (trop-perçu vérifié) |
| Achats | ✅ | ✅ | ✅ (séparation inline) | ✅ | 🟡 |
| Projets / OT / PV | ✅ | ✅ | ✅ | ✅ | 🟡 |
| RH (collab., absences, temps, habilitations) | ✅ | ✅ | ✅ | ✅ | 🟡 |
| QHSE (incidents, risques, actions) | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Stocks (articles, mouvements, magasins) | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Rapports | ✅ | N/A | N/A | ✅ (export tracé) | ✅ |

## Détail

### Administration
Utilisateurs, rôles, permissions, modules (activation/désactivation), société, journal d'audit, sauvegardes. **RBAC double verrou** confirmé (`autorisation.ts`). Activation/désactivation de module recalcule l'accès par rôle (`session.ts`). Réinitialisation de mot de passe tracée, verrouillage/déverrouillage de compte (`administration/actions.ts:308`). **Création de rôle** protège le dernier accès (`roles/[id]/page.tsx` — « filet » super-admin). **Statut : solide.** Réserve : matrice de permissions non documentée hors code (AUD-008).

### Référentiels
Tiers (client/fournisseur/partenaire/sous-traitant) avec formes juridiques sénégalaises et NINEA/RCCM conditionnels, contact principal obligatoire, e-mail obligatoire ; sites avec appartenance PROPRE/CLIENT (client obligatoire si non-propre) ; prestations. CRUD + archivage + export CSV. **🟡** : parcours complets non rejoués E2E.

### Équipements + maintenance **(vérifié en session)**
Fiche de maintenance **déclaration → compte rendu → validation**, le remplissage **et** la validation pilotent le statut (passage « en maintenance » puis retour au statut d'avant, report d'échéance ; non-conforme → hors service). Secours admin manuel réservé au super-admin. **Séparation des tâches appliquée via le helper** (`maintenance-actions.ts`). **Statut : ✅ conforme vérifié.**

### Commercial (devis → proforma → commande → facture → acompte → avoir)
Calculs HT/remise/TVA/TTC entiers maîtrisés (`ventes.ts` — **✅ vérifié**), numérotation sans trou (**✅**), transformation devis→commande→facture, avoir plafonné au total facture (`actions.ts:492` — **✅**), transitions de statut gardées. **Réserve (AUD-001)** : aucun contrôle « émetteur ≠ validateur » sur l'émission des pièces commerciales. **🟡.**

### Finances / Trésorerie / Dépenses
Encaissements, décaissements, mouvements, comptes de trésorerie, dépenses, budgets. **Prévention du trop-perçu côté serveur** (`finances/actions.ts:164` : `montant > reste + 1` rejeté — **✅ vérifié**). Montant réglé = encaissements (ENTREE non annulés) + avoirs imputés (`reglement.ts:50` — **✅**). **🟡→✅** sur l'intégrité monétaire.

### Achats (demande → approbation → commande fournisseur → réception → facture → règlement)
**Séparation des tâches appliquée en ligne** : l'approbateur doit différer du demandeur (`achats/actions.ts:131` — **✅**). Numérotation, statuts, liaison fournisseur. **🟡** sur le parcours complet E2E ; **AUD-001** : contrôle réimplémenté localement plutôt que via le helper central.

### Projets / Ordres de travail / PV de réception
Projets multisites, activités/jalons, avancement déduit des activités, ordres de travail avec **journal des activités** (consignation de toutes les activités terrain — ajout/suppression vérifiés en session), PV de réception multisites avec réserves et répercussion du statut site. Rentabilité prévue/réelle (`rentabilite.ts`, alignée sur les rapports). **🟡** (codé, gardé, partiellement vérifié).

### RH (collaborateurs, absences, feuilles de temps, habilitations)
Dossier d'employé (état civil, social/paie, pièces), salaire mensuel (et non coût horaire), coordonnées obligatoires. Absences **demande → approbation** (`rh/actions.ts` — statuer réservé à `absence.valider`), feuilles de temps, habilitations avec échéances. **🟡** sur les parcours complets. **Réserve AUD-004** : pièces du dossier RH accessibles via `document.lire` global.

### QHSE (incidents, risques, inspections, non-conformités, actions correctives)
Incidents, risques (gravité/probabilité), actions correctives, documentation. Libellés et statuts présents (`qhse.ts`). **🟡** : chaîne incident → action → vérification → clôture non rejouée E2E.

### Stocks (articles, mouvements, magasins, valorisation)
Articles, mouvements (entrée/sortie/transfert), magasins, niveaux de stock (`niveaux-stock.ts`), valorisation. Formulaires harmonisés (passe UX précédente). **🟡** : inventaire complet et valorisation sous volume non éprouvés.

### Rapports
Projets, financier, commercial — agrégations `groupBy` batchées (**pas de N+1**), graphiques recharts, export CSV **doublement gardé** (`rapport.exporter` + permission métier) et tracé. **✅** sur la mécanique de lecture/export.

## Fonctionnalités annoncées vs réalisées
Aucune **fonctionnalité fantôme** majeure détectée : les écrans correspondent à des actions serveur réelles et gardées. L'entrée de navigation « Pilotage financier » et les modules « à venir » étaient marqués par phase (`navigation.ts` — `phase?`), ce qui est honnête. Point d'attention : la **séparation des tâches** est **annoncée plus largement qu'implémentée** (AUD-001) — seule divergence fonctionnalité/déclaration relevée.
