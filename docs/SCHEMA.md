# SCHEMA — modèle de données FlowRun

Document de gouvernance (AUD-008). Référence : `prisma/schema.prisma`
(**43 modèles**, 74 index, 31 contraintes d'unicité). SQLite ; portable
PostgreSQL sans migration de type (énumérations en `String` + Zod).

## Conventions transverses

- **Montants** : entiers **F CFA (XOF)** — pas de flottant (zéro dérive d'arrondi).
- **Quantités** : `Float` (mètres, heures, litres).
- **Énumérations** : `String` contraint par Zod côté applicatif (Prisma ne gère pas
  `enum` avec SQLite ; choix portable).
- **Dates** : `DateTime` UTC ; affichage Africa/Dakar.
- **Suppression** : jamais physique sur une pièce émise → statut `ANNULE`/`ANNULEE`
  ou pièce inverse (avoir) ; `archiveLe` pour les référentiels.
- **Suppressions en cascade** : ~25 `Cascade`, ~29 `SetNull`, 4 `Restrict`
  (les pièces financières protègent leurs parents par `Restrict`).

## Domaines et modèles

### A — Identité, accès, sécurité
`Utilisateur` (scrypt, échecs/blocage), `Session` (jeton haché + pepper, expiration,
révocation), `Role`, `Permission`, `RolePermission`, `UtilisateurRole`.

### B — Modules activables
`Module` (actif, noyau, dépendances), `ModuleRestriction` (restriction par rôle).

### C — Paramètres société et numérotation
`Societe`, `Sequence` (compteur par type de pièce et par année — clé `typeCode+annee`,
cœur de la numérotation sans trou).

### D — Tiers
`Tiers` (clients / fournisseurs / partenaires, natures cumulables), `Contact`.

### E — Sites, prestations, équipements
`Site`, `Prestation` (catalogue), `Equipement`, `MaintenanceEquipement`
(fiche → compte rendu → validation → retour statut).

### F — Projets
`Projet` (budgets prévisionnels vente/coût, statut, avancement), `ProjetSite`
(déploiement multisite, statut par site).

### G — Collaborateurs
`Collaborateur` (**salaire mensuel** — pas de coût horaire ; cf. chaîne 3 de l'audit :
le temps n'est pas valorisé en coût projet).

### H — Documentation
`Document` (confidentialité C0→C3 ; rattachements tiers/site/projet/collaborateur ;
pièces RH réservées au droit RH — AUD-004).

### I — Audit
`JournalAudit` (acteur, action, entité, résumé, IP ; traces d'accès refusé/export).

### J — Gestion commerciale
`PieceVente` (DEVIS / PROFORMA / COMMANDE / FACTURE / FACTURE_ACOMPTE / AVOIR ;
filiation `pieceSource` ; totaux figés ; instantané fiscal), `LigneVente`.

### L — Trésorerie
`Compte` (banque / caisse / mobile money), `Mouvement` (ENTRÉE/SORTIE ; nature ;
rattachements facture vente/achat, dépense, tiers, projet ; `annuleLe`).

### M — Dépenses
`Depense` (DÉPENSE / NOTE_FRAIS ; statuts ; imputation projet).

### N — Achats
`PieceAchat` (DEMANDE_ACHAT / COMMANDE_FOURNISSEUR / FACTURE_FOURNISSEUR ; filiation),
`LigneAchat`.

### O — Projets et opérations
`Activite`, `OrdreTravail`, `ActiviteIntervention` (journal), `PvReception`,
`PvReceptionSite`, `PvReserve` (réserves → statut site).

### P — Ressources humaines
`Absence`, `FeuilleTemps` (durée en **jours**), `Habilitation`.

### Q — QHSE
`Incident` (nature, gravité, statut DÉCLARÉ→CLÔTURÉ), `Risque` (criticité
probabilité×gravité), `ActionCorrective` (liée incident/risque, cascade).

### R — Stocks
`Magasin`, `Article`, `MouvementStock` (ENTRÉE/SORTIE/TRANSFERT/AJUSTEMENT ;
niveau net calculé ; valorisation).

## Règles d'intégrité clés (prouvées par test)

- **Numérotation** : séquence continue par type/année, attribuée dans la transaction
  de création ; aucun numéro réutilisé (pièce annulée garde son numéro).
- **Règlement** : `montant réglé` = somme des encaissements non annulés + avoirs
  imputés ; jamais saisi ; statut recalculé. Idem paiement fournisseur.
- **Trop-perçu** : encaissement plafonné au reste dû.
- **Rentabilité projet** : produit facturé HT (net d'avoirs) − (dépenses approuvées
  + factures fournisseurs HT). Le temps saisi n'entre pas dans le coût (choix
  d'entreprise documenté).

> Pour régénérer un schéma annoté : `npx prisma format` puis lecture de
> `prisma/schema.prisma` (seul fichier faisant foi).
