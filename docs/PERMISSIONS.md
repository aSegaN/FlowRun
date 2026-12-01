# PERMISSIONS — matrice des rôles

> **Document généré** par `scripts/generer-permissions.ts` depuis `src/lib/catalogue.ts`.
> Ne pas éditer à la main : relancer le générateur après toute évolution du RBAC.
> Dernière génération : 2026-11-30.

Double verrou : un accès exige (1) que le **module** soit actif et non restreint,
et (2) que le rôle porte la **permission** `ressource.action`. Le super administrateur
a toutes les permissions. Légende des actions :

| Lettre | Action |
|:---:|---|
| L | Consulter |
| C | Creer |
| M | Modifier |
| V | Valider |
| A | Annuler |
| E | Exporter |
| ★ | Administrer |

## Rôles

| Rôle | Code | Rang | Description |
|---|---|:---:|---|
| Super administrateur | `SUPER_ADMIN` | 10 | Acces integral, y compris le parametrage des modules, des roles et la restauration des sauvegardes. |
| Direction générale | `DIRECTION` | 20 | Vue consolidee sur toute l'entreprise, validation des engagements et des pieces commerciales. |
| Finance et comptabilité | `FINANCE` | 30 | Tresorerie, facturation, recouvrement, depenses et budgets. Ne valide pas les engagements d'achat. |
| Commercial | `COMMERCIAL` | 40 | Prospection, devis, commandes et suivi client. Emet les pieces mais ne les valide pas seul. |
| Chef de projet | `CHEF_PROJET` | 50 | Pilotage des projets multisites : planification, ressources, avancement, receptions et couts. |
| Opérations et terrain | `OPERATIONS` | 60 | Execution des interventions : ordres de travail, rapports, consommations de stock et incidents. |
| Ressources humaines | `RH` | 70 | Dossiers du personnel, contrats, absences, conges, competences et feuilles de temps. |
| QHSE | `QHSE` | 80 | Risques, inspections, incidents, non-conformites, plans d'actions, EPI et documentation qualite. |
| Collaborateur | `COLLABORATEUR` | 90 | Acces de base : consultation des referentiels, saisie de ses temps et declaration d'incidents. |

## Accès par module (✓ = au moins une permission)

| Module | SUPER_ADMIN | DIRECTION | FINANCE | COMMERCIAL | CHEF_PROJET | OPERATIONS | RH | QHSE | COLLABORATEUR |
|---|---|---|---|---|---|---|---|---|---|
| Administration | ✓ | ✓ | ✓ | · | · | · | ✓ | · | · |
| Référentiels | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Documents | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Commercial | ✓ | ✓ | ✓ | ✓ | ✓ | · | · | · | · |
| Achats | ✓ | ✓ | ✓ | · | ✓ | ✓ | · | · | · |
| Finances | ✓ | ✓ | ✓ | · | ✓ | · | · | · | · |
| Rapports | ✓ | ✓ | ✓ | ✓ | ✓ | · | · | · | · |
| Projets | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ressources humaines | ✓ | ✓ | ✓ | · | ✓ | ✓ | ✓ | · | ✓ |
| QHSE | ✓ | ✓ | · | · | ✓ | ✓ | · | ✓ | ✓ |
| Stocks et équipements | ✓ | ✓ | · | · | ✓ | ✓ | · | · | · |

## Détail par rôle

### Super administrateur (`SUPER_ADMIN`) — 194 permissions

| Module | Ressource | Actions |
|---|---|---|
| Administration | Parametres societe | L M |
| Administration | Utilisateurs | L C M A ★ |
| Administration | Roles et permissions | L C M A ★ |
| Administration | Activation des modules | L ★ |
| Administration | Journal d'audit | L E |
| Administration | Sauvegarde et restauration | L ★ |
| Référentiels | Clients, fournisseurs, partenaires | L C M A E |
| Référentiels | Contacts | L C M A |
| Référentiels | Sites | L C M A E |
| Référentiels | Catalogue de prestations | L C M A E |
| Référentiels | Equipements | L C M V A E |
| Référentiels | Collaborateurs | L C M A E |
| Documents | Documents | L C M A E ★ |
| Commercial | Opportunites | L C M A |
| Commercial | Devis et proformas | L C M V A E |
| Commercial | Commandes clients | L C M V A E |
| Commercial | Factures clients | L C M V A E |
| Commercial | Encaissements | L C M V A |
| Achats | Demandes d'achat | L C M V A |
| Achats | Commandes fournisseurs | L C M V A E |
| Achats | Factures fournisseurs | L C M V A |
| Finances | Comptes de tresorerie | L C M A |
| Finances | Mouvements de tresorerie | L C M V A E |
| Finances | Depenses et notes de frais | L C M V A |
| Finances | Budgets et previsions | L C M V E |
| Rapports | Rapports et analyses | L E |
| Projets | Projets | L C M V A E |
| Projets | Activites et jalons | L C M V A |
| Projets | Ordres de travail | L C M V A |
| Projets | PV de reception | L C M V A E |
| Ressources humaines | Dossiers du personnel | L C M A E |
| Ressources humaines | Presences, absences et conges | L C M V A |
| Ressources humaines | Feuilles de temps | L C M V A E |
| QHSE | Registre des risques | L C M V A |
| QHSE | Incidents et accidents | L C M V A E |
| QHSE | Inspections et audits | L C M V A |
| QHSE | Plans d'actions | L C M V A |
| Stocks et équipements | Articles | L C M A E |
| Stocks et équipements | Mouvements de stock | L C M V A E |
| Stocks et équipements | Inventaires | L C M V A |

### Direction générale (`DIRECTION`) — 136 permissions

| Module | Ressource | Actions |
|---|---|---|
| Administration | Parametres societe | L |
| Administration | Utilisateurs | L |
| Administration | Activation des modules | L |
| Administration | Journal d'audit | L E |
| Référentiels | Clients, fournisseurs, partenaires | L C M A E |
| Référentiels | Contacts | L C M A |
| Référentiels | Sites | L C M A E |
| Référentiels | Catalogue de prestations | L C M A E |
| Référentiels | Equipements | L C M V A E |
| Référentiels | Collaborateurs | L |
| Documents | Documents | L C M A E ★ |
| Commercial | Opportunites | L C M A |
| Commercial | Devis et proformas | L C M V A E |
| Commercial | Commandes clients | L C M V A E |
| Commercial | Factures clients | L C M V A E |
| Commercial | Encaissements | L C M V A |
| Achats | Demandes d'achat | L C M V A |
| Achats | Commandes fournisseurs | L C M V A E |
| Achats | Factures fournisseurs | L C M V A |
| Finances | Comptes de tresorerie | L |
| Finances | Mouvements de tresorerie | L V E |
| Finances | Depenses et notes de frais | L V |
| Finances | Budgets et previsions | L C M V E |
| Rapports | Rapports et analyses | L E |
| Projets | Projets | L C M V A E |
| Projets | Activites et jalons | L C M V A |
| Projets | Ordres de travail | L C M V A |
| Projets | PV de reception | L C M V A E |
| Ressources humaines | Dossiers du personnel | L |
| Ressources humaines | Presences, absences et conges | L V |
| Ressources humaines | Feuilles de temps | L V |
| QHSE | Registre des risques | L |
| QHSE | Incidents et accidents | L C M V A E |
| QHSE | Inspections et audits | L |
| QHSE | Plans d'actions | L C M V A |
| Stocks et équipements | Articles | L |
| Stocks et équipements | Mouvements de stock | L |
| Stocks et équipements | Inventaires | L |

### Finance et comptabilité (`FINANCE`) — 55 permissions

| Module | Ressource | Actions |
|---|---|---|
| Administration | Parametres societe | L |
| Référentiels | Clients, fournisseurs, partenaires | L C M E |
| Référentiels | Contacts | L |
| Référentiels | Sites | L |
| Référentiels | Catalogue de prestations | L |
| Référentiels | Collaborateurs | L |
| Documents | Documents | L C E |
| Commercial | Devis et proformas | L |
| Commercial | Commandes clients | L |
| Commercial | Factures clients | L C M V A E |
| Commercial | Encaissements | L C M V A |
| Achats | Demandes d'achat | L |
| Achats | Commandes fournisseurs | L |
| Achats | Factures fournisseurs | L C M |
| Finances | Comptes de tresorerie | L C M A |
| Finances | Mouvements de tresorerie | L C M V A E |
| Finances | Depenses et notes de frais | L C M V A |
| Finances | Budgets et previsions | L C M V E |
| Rapports | Rapports et analyses | L E |
| Projets | Projets | L |
| Ressources humaines | Feuilles de temps | L E |

### Commercial (`COMMERCIAL`) — 34 permissions

| Module | Ressource | Actions |
|---|---|---|
| Référentiels | Clients, fournisseurs, partenaires | L C M E |
| Référentiels | Contacts | L C M A |
| Référentiels | Sites | L C M |
| Référentiels | Catalogue de prestations | L |
| Référentiels | Collaborateurs | L |
| Documents | Documents | L C E |
| Commercial | Opportunites | L C M A |
| Commercial | Devis et proformas | L C M E |
| Commercial | Commandes clients | L C M E |
| Commercial | Factures clients | L C E |
| Commercial | Encaissements | L |
| Rapports | Rapports et analyses | L |
| Projets | Projets | L |

### Chef de projet (`CHEF_PROJET`) — 57 permissions

| Module | Ressource | Actions |
|---|---|---|
| Référentiels | Clients, fournisseurs, partenaires | L |
| Référentiels | Contacts | L |
| Référentiels | Sites | L C M A E |
| Référentiels | Catalogue de prestations | L |
| Référentiels | Equipements | L M V |
| Référentiels | Collaborateurs | L |
| Documents | Documents | L C M E |
| Commercial | Devis et proformas | L |
| Commercial | Commandes clients | L |
| Commercial | Factures clients | L |
| Achats | Demandes d'achat | L C M |
| Achats | Commandes fournisseurs | L |
| Finances | Budgets et previsions | L |
| Rapports | Rapports et analyses | L |
| Projets | Projets | L C M V A E |
| Projets | Activites et jalons | L C M V A |
| Projets | Ordres de travail | L C M V A |
| Projets | PV de reception | L C M V A E |
| Ressources humaines | Feuilles de temps | L V |
| QHSE | Registre des risques | L |
| QHSE | Incidents et accidents | L C |
| QHSE | Plans d'actions | L C |
| Stocks et équipements | Articles | L |
| Stocks et équipements | Mouvements de stock | L C |

### Opérations et terrain (`OPERATIONS`) — 25 permissions

| Module | Ressource | Actions |
|---|---|---|
| Référentiels | Clients, fournisseurs, partenaires | L |
| Référentiels | Sites | L |
| Référentiels | Catalogue de prestations | L |
| Référentiels | Equipements | L |
| Documents | Documents | L C |
| Achats | Demandes d'achat | L C |
| Projets | Projets | L |
| Projets | Activites et jalons | L M |
| Projets | Ordres de travail | L C M |
| Projets | PV de reception | L C |
| Ressources humaines | Feuilles de temps | L C M |
| QHSE | Registre des risques | L |
| QHSE | Incidents et accidents | L C |
| Stocks et équipements | Articles | L |
| Stocks et équipements | Mouvements de stock | L C |

### Ressources humaines (`RH`) — 28 permissions

| Module | Ressource | Actions |
|---|---|---|
| Administration | Utilisateurs | L |
| Référentiels | Sites | L |
| Référentiels | Collaborateurs | L C M A E |
| Documents | Documents | L C M E |
| Projets | Projets | L |
| Ressources humaines | Dossiers du personnel | L C M A E |
| Ressources humaines | Presences, absences et conges | L C M V A |
| Ressources humaines | Feuilles de temps | L C M V A E |

### QHSE (`QHSE`) — 36 permissions

| Module | Ressource | Actions |
|---|---|---|
| Référentiels | Clients, fournisseurs, partenaires | L |
| Référentiels | Sites | L |
| Référentiels | Equipements | L M V |
| Référentiels | Collaborateurs | L |
| Documents | Documents | L C M A E ★ |
| Projets | Projets | L |
| Projets | Activites et jalons | L |
| Projets | Ordres de travail | L |
| QHSE | Registre des risques | L C M V A |
| QHSE | Incidents et accidents | L C M V A E |
| QHSE | Inspections et audits | L C M V A |
| QHSE | Plans d'actions | L C M V A |

### Collaborateur (`COLLABORATEUR`) — 13 permissions

| Module | Ressource | Actions |
|---|---|---|
| Référentiels | Clients, fournisseurs, partenaires | L |
| Référentiels | Sites | L |
| Référentiels | Catalogue de prestations | L |
| Documents | Documents | L |
| Projets | Projets | L |
| Projets | Activites et jalons | L |
| Projets | Ordres de travail | L |
| Ressources humaines | Presences, absences et conges | L C |
| Ressources humaines | Feuilles de temps | L C |
| QHSE | Incidents et accidents | L C |

