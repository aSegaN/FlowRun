/**
 * Registre des listes exportables. Chaque entrée décrit, pour une entité :
 *  - le titre (nom de fichier et en-tête du document imprimable) ;
 *  - la permission exigée (le même verrou module + permission que l'écran) ;
 *  - le chargement des lignes, qui réutilise le constructeur de requête partagé
 *    avec la page — donc exactement les mêmes filtres que ceux affichés ;
 *  - les colonnes (fonction de la session : une colonne sensible, comme le coût
 *    horaire, n'apparaît que si le profil y a droit).
 *
 * L'export reprend toute la liste filtrée, pas seulement la page visible, mais
 * reste plafonné pour ne pas charger un volume déraisonnable en mémoire.
 */

import "server-only";
import type { Prisma } from "@prisma/client";
import type { UtilisateurSession } from "@/lib/session";
import { peut, filtreDocumentsAutorises } from "@/lib/autorisation";
import { prisma } from "@/lib/prisma";
import type { ColonneExport } from "@/lib/export";
import type { ParametresListe } from "@/lib/liste";
import { formatDate, formatDateHeure, formatNombre, listeDepuisTexte } from "@/lib/utils";
import { formatOctets } from "@/lib/stockage";
import { nomsSites, nomsCollaborateurs } from "@/lib/noms";
import { stocksParArticle } from "@/lib/niveaux-stock";
import { LIBELLE_TYPE_ABSENCE, LIBELLE_STATUT_ABSENCE } from "@/lib/rh";
import {
  LIBELLE_NATURE_INCIDENT, LIBELLE_GRAVITE_INCIDENT, LIBELLE_STATUT_INCIDENT,
  LIBELLE_CATEGORIE_RISQUE, LIBELLE_STATUT_RISQUE,
} from "@/lib/qhse";
import {
  LIBELLE_CATEGORIE_ARTICLE, LIBELLE_TYPE_MOUVEMENT_STOCK, LIBELLE_TYPE_MAGASIN,
} from "@/lib/stocks";
import { LIBELLE_STATUT_OT } from "@/lib/operations";
import {
  LIBELLE_NATURE_TIERS,
  LIBELLE_TYPE_SITE,
  LIBELLE_FAMILLE,
  LIBELLE_NATURE_PRESTATION,
  LIBELLE_CATEGORIE_EQUIPEMENT,
  LIBELLE_ETAT_EQUIPEMENT,
  LIBELLE_TYPE_CONTRAT,
  LIBELLE_STATUT_PROJET,
  LIBELLE_CATEGORIE_DOCUMENT,
  LIBELLE_CONFIDENTIALITE,
} from "@/lib/validation";
import { LIBELLE_TYPE_PIECE, LIBELLE_STATUT_VENTE } from "@/lib/ventes";
import { LIBELLE_TYPE_ACHAT, LIBELLE_STATUT_ACHAT } from "@/lib/achats";
import { LIBELLE_CATEGORIE_DEPENSE, LIBELLE_NATURE_MOUVEMENT } from "@/lib/validation-ventes";
import { LIBELLE_ACTION_AUDIT } from "@/lib/audit";
import {
  requeteTiers,
  requeteSites,
  requetePrestations,
  requeteEquipements,
  requeteCollaborateurs,
  requeteDevis,
  requeteCommandesVente,
  requeteFacturesVente,
  requeteDemandesAchat,
  requeteCommandesAchat,
  requeteFacturesAchat,
  requeteDepenses,
  requeteTresorerie,
  requeteProjets,
  requeteDocuments,
  requeteAudit,
  requeteAbsences,
  requeteTemps,
  requeteIncidents,
  requeteRisques,
  requeteArticles,
  requeteMouvementsStock,
  requeteMagasins,
  requeteOrdresTravail,
} from "@/lib/exports/requetes";

const LIBELLE_STATUT_DEPENSE: Record<string, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "À approuver",
  APPROUVEE: "Approuvée",
  PAYEE: "Payée",
  REJETEE: "Rejetée",
};

/** Plafond de lignes par export (garde-fou mémoire). */
export const MAX_LIGNES_EXPORT = 10_000;

export type DescripteurExport = {
  titre: string;
  permission: string;
  colonnes: (session: UtilisateurSession) => ColonneExport<Record<string, unknown>>[];
  // `session` permet de cloisonner les lignes sensibles (CA-03) ; la plupart des
  // descripteurs l'ignorent.
  charger: (parametres: ParametresListe, session: UtilisateurSession) => Promise<Record<string, unknown>[]>;
};

/**
 * Assemble un descripteur. Les arguments sont positionnels — `charger` avant
 * `colonnes` — pour que le type de ligne T soit figé depuis le payload Prisma
 * (charger) avant le typage des accès aux colonnes.
 */
function definir<T extends object>(
  base: { titre: string; permission: string },
  charger: (parametres: ParametresListe, session: UtilisateurSession) => Promise<T[]>,
  colonnes: (session: UtilisateurSession) => ColonneExport<T>[],
): DescripteurExport {
  return { ...base, charger, colonnes } as unknown as DescripteurExport;
}

function dateCsv(d: Date | null | undefined): string {
  return d ? formatDate(d) : "";
}

function ouiNon(v: boolean): string {
  return v ? "Oui" : "Non";
}

// Colonnes partagées des pièces de vente et d'achat (types structurels : la
// même définition sert devis, commandes et factures, dont les requêtes
// renvoient toutes au moins ces champs).
type LignePieceVente = {
  numero: string;
  date: Date;
  type: string;
  statut: string;
  objet: string | null;
  dateValidite: Date | null;
  dateEcheance: Date | null;
  totalHT: number;
  totalTva: number;
  totalTTC: number;
  client: { raisonSociale: string };
};

function colonnesPieceVente(): ColonneExport<LignePieceVente>[] {
  return [
    { entete: "Numéro", valeur: (d) => d.numero },
    { entete: "Date", valeur: (d) => dateCsv(d.date) },
    { entete: "Type", valeur: (d) => LIBELLE_TYPE_PIECE[d.type as keyof typeof LIBELLE_TYPE_PIECE] ?? d.type },
    { entete: "Client", valeur: (d) => d.client.raisonSociale },
    { entete: "Objet", valeur: (d) => d.objet ?? "" },
    { entete: "Statut", valeur: (d) => LIBELLE_STATUT_VENTE[d.statut] ?? d.statut },
    { entete: "Total HT (F CFA)", valeur: (d) => d.totalHT },
    { entete: "TVA (F CFA)", valeur: (d) => d.totalTva },
    { entete: "Total TTC (F CFA)", valeur: (d) => d.totalTTC },
    { entete: "Validité", valeur: (d) => dateCsv(d.dateValidite) },
    { entete: "Échéance", valeur: (d) => dateCsv(d.dateEcheance) },
  ];
}

type LignePieceAchat = {
  numero: string;
  date: Date;
  type: string;
  statut: string;
  objet: string | null;
  reference: string | null;
  dateEcheance: Date | null;
  dateReception: Date | null;
  totalHT: number;
  totalTva: number;
  totalTTC: number;
  fournisseur: { raisonSociale: string } | null;
  projet: { nom: string } | null;
};

function colonnesPieceAchat(): ColonneExport<LignePieceAchat>[] {
  return [
    { entete: "Numéro", valeur: (a) => a.numero },
    { entete: "Date", valeur: (a) => dateCsv(a.date) },
    { entete: "Type", valeur: (a) => LIBELLE_TYPE_ACHAT[a.type as keyof typeof LIBELLE_TYPE_ACHAT] ?? a.type },
    { entete: "Fournisseur", valeur: (a) => a.fournisseur?.raisonSociale ?? "" },
    { entete: "Projet", valeur: (a) => a.projet?.nom ?? "" },
    { entete: "Référence", valeur: (a) => a.reference ?? "" },
    { entete: "Objet", valeur: (a) => a.objet ?? "" },
    { entete: "Statut", valeur: (a) => LIBELLE_STATUT_ACHAT[a.statut] ?? a.statut },
    { entete: "Total HT (F CFA)", valeur: (a) => a.totalHT },
    { entete: "TVA (F CFA)", valeur: (a) => a.totalTva },
    { entete: "Total TTC (F CFA)", valeur: (a) => a.totalTTC },
    { entete: "Échéance", valeur: (a) => dateCsv(a.dateEcheance) },
    { entete: "Réception", valeur: (a) => dateCsv(a.dateReception) },
  ];
}

const INCLUDE_PIECE_ACHAT = {
  fournisseur: { select: { raisonSociale: true } },
  projet: { select: { nom: true } },
} as const;

export const REGISTRE_EXPORTS: Record<string, DescripteurExport> = {
  tiers: definir(
    { titre: "Clients et fournisseurs", permission: "tiers.lire" },
    (p) => {
      const { where, orderBy } = requeteTiers(p);
      return prisma.tiers.findMany({
        where,
        orderBy,
        take: MAX_LIGNES_EXPORT,
        include: { _count: { select: { contacts: true, sites: true, projets: true } } },
      });
    },
    () => [
      { entete: "Code", valeur: (t) => t.code },
      { entete: "Raison sociale", valeur: (t) => t.raisonSociale },
      { entete: "Sigle", valeur: (t) => t.sigle ?? "" },
      {
        entete: "Natures",
        valeur: (t) =>
          listeDepuisTexte(t.natures)
            .map((n) => LIBELLE_NATURE_TIERS[n as keyof typeof LIBELLE_NATURE_TIERS] ?? n)
            .join(" / "),
      },
      { entete: "NINEA", valeur: (t) => t.ninea ?? "" },
      { entete: "Ville", valeur: (t) => t.ville ?? "" },
      { entete: "Région", valeur: (t) => t.region ?? "" },
      { entete: "Téléphone", valeur: (t) => t.telephone ?? "" },
      { entete: "Email", valeur: (t) => t.email ?? "" },
      { entete: "Plafond crédit (F CFA)", valeur: (t) => t.plafondCredit ?? "" },
      { entete: "Contacts", valeur: (t) => t._count.contacts },
      { entete: "Sites", valeur: (t) => t._count.sites },
      { entete: "Projets", valeur: (t) => t._count.projets },
      { entete: "Créé le", valeur: (t) => dateCsv(t.creeLe) },
      { entete: "Archivé le", valeur: (t) => dateCsv(t.archiveLe) },
    ],
  ),

  sites: definir(
    { titre: "Sites", permission: "site.lire" },
    (p) => {
      const { where, orderBy } = requeteSites(p);
      return prisma.site.findMany({
        where,
        orderBy,
        take: MAX_LIGNES_EXPORT,
        include: {
          client: { select: { raisonSociale: true } },
          _count: { select: { projetSites: true, equipements: true } },
        },
      });
    },
    () => [
      { entete: "Code", valeur: (s) => s.code },
      { entete: "Nom", valeur: (s) => s.nom },
      { entete: "Type", valeur: (s) => LIBELLE_TYPE_SITE[s.type as keyof typeof LIBELLE_TYPE_SITE] ?? s.type },
      { entete: "Client", valeur: (s) => s.client?.raisonSociale ?? "" },
      { entete: "Ville", valeur: (s) => s.ville ?? "" },
      { entete: "Région", valeur: (s) => s.region ?? "" },
      { entete: "Adresse", valeur: (s) => s.adresse ?? "" },
      { entete: "Projets", valeur: (s) => s._count.projetSites },
      { entete: "Équipements", valeur: (s) => s._count.equipements },
      { entete: "Créé le", valeur: (s) => dateCsv(s.creeLe) },
    ],
  ),

  prestations: definir(
    { titre: "Catalogue de prestations", permission: "prestation.lire" },
    (p) => {
      const { where, orderBy } = requetePrestations(p);
      return prisma.prestation.findMany({ where, orderBy, take: MAX_LIGNES_EXPORT });
    },
    () => [
      { entete: "Code", valeur: (p) => p.code },
      { entete: "Libellé", valeur: (p) => p.libelle },
      { entete: "Métier", valeur: (p) => LIBELLE_FAMILLE[p.famille as keyof typeof LIBELLE_FAMILLE] ?? p.famille },
      {
        entete: "Nature",
        valeur: (p) =>
          LIBELLE_NATURE_PRESTATION[p.nature as keyof typeof LIBELLE_NATURE_PRESTATION] ?? p.nature,
      },
      { entete: "Unité", valeur: (p) => p.unite },
      { entete: "Prix HT (F CFA)", valeur: (p) => p.prixUnitaire },
      { entete: "Coût standard (F CFA)", valeur: (p) => p.coutStandard },
      { entete: "Marge (F CFA)", valeur: (p) => p.prixUnitaire - p.coutStandard },
      { entete: "Archivé le", valeur: (p) => dateCsv(p.archiveLe) },
    ],
  ),

  equipements: definir(
    { titre: "Equipements", permission: "equipement.lire" },
    (p) => {
      const { where, orderBy } = requeteEquipements(p);
      return prisma.equipement.findMany({
        where,
        orderBy,
        take: MAX_LIGNES_EXPORT,
        include: { site: { select: { nom: true } } },
      });
    },
    () => [
      { entete: "Code", valeur: (e) => e.code },
      { entete: "Libellé", valeur: (e) => e.libelle },
      {
        entete: "Catégorie",
        valeur: (e) =>
          LIBELLE_CATEGORIE_EQUIPEMENT[e.categorie as keyof typeof LIBELLE_CATEGORIE_EQUIPEMENT] ??
          e.categorie,
      },
      { entete: "État", valeur: (e) => LIBELLE_ETAT_EQUIPEMENT[e.etat as keyof typeof LIBELLE_ETAT_EQUIPEMENT] ?? e.etat },
      { entete: "Marque", valeur: (e) => e.marque ?? "" },
      { entete: "Modèle", valeur: (e) => e.modele ?? "" },
      { entete: "N° série", valeur: (e) => e.numeroSerie ?? "" },
      { entete: "Immatriculation", valeur: (e) => e.immatriculation ?? "" },
      { entete: "Site", valeur: (e) => e.site?.nom ?? "" },
      { entete: "Prochaine maintenance", valeur: (e) => dateCsv(e.prochaineMaintenance) },
      { entete: "Valeur acquisition (F CFA)", valeur: (e) => e.valeurAcquisition ?? "" },
    ],
  ),

  collaborateurs: definir(
    { titre: "Collaborateurs", permission: "collaborateur.lire" },
    (p) => {
      const { where, orderBy } = requeteCollaborateurs(p);
      return prisma.collaborateur.findMany({
        where,
        orderBy,
        take: MAX_LIGNES_EXPORT,
        include: { utilisateur: { select: { email: true, actif: true } } },
      });
    },
    (session) => [
      { entete: "Matricule", valeur: (c) => c.matricule },
      { entete: "Nom", valeur: (c) => c.nom },
      { entete: "Prénom", valeur: (c) => c.prenom },
      { entete: "Fonction", valeur: (c) => c.fonction ?? "" },
      { entete: "Département", valeur: (c) => c.departement ?? "" },
      {
        entete: "Type contrat",
        valeur: (c) => LIBELLE_TYPE_CONTRAT[c.typeContrat as keyof typeof LIBELLE_TYPE_CONTRAT] ?? c.typeContrat,
      },
      { entete: "Date entrée", valeur: (c) => dateCsv(c.dateEntree) },
      { entete: "Email compte", valeur: (c) => c.utilisateur?.email ?? "" },
      { entete: "Compte actif", valeur: (c) => (c.utilisateur ? ouiNon(c.utilisateur.actif) : "") },
      // Le salaire est une donnée sensible : même verrou qu'à l'écran.
      ...(peut(session, "collaborateur.modifier")
        ? [
            {
              entete: "Salaire mensuel brut (F CFA)",
              valeur: (c: Prisma.CollaborateurGetPayload<object>) => c.salaire ?? "",
            },
          ]
        : []),
    ],
  ),

  "devis": definir(
    { titre: "Devis et proformas", permission: "devis.lire" },
    (p) => {
      const { where, orderBy } = requeteDevis(p);
      return prisma.pieceVente.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: { client: { select: { raisonSociale: true } } },
      });
    },
    () => colonnesPieceVente(),
  ),

  "commandes-vente": definir(
    { titre: "Commandes clients", permission: "commande_client.lire" },
    (p) => {
      const { where, orderBy } = requeteCommandesVente(p);
      return prisma.pieceVente.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: { client: { select: { raisonSociale: true } } },
      });
    },
    () => colonnesPieceVente(),
  ),

  "factures-vente": definir(
    { titre: "Factures clients", permission: "facture.lire" },
    (p) => {
      const { where, orderBy } = requeteFacturesVente(p);
      return prisma.pieceVente.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: { client: { select: { raisonSociale: true } } },
      });
    },
    () => colonnesPieceVente(),
  ),

  "demandes-achat": definir(
    { titre: "Demandes d'achat", permission: "demande_achat.lire" },
    (p) => {
      const { where, orderBy } = requeteDemandesAchat(p);
      return prisma.pieceAchat.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT, include: INCLUDE_PIECE_ACHAT,
      });
    },
    () => colonnesPieceAchat(),
  ),

  "commandes-achat": definir(
    { titre: "Commandes fournisseurs", permission: "commande_fournisseur.lire" },
    (p) => {
      const { where, orderBy } = requeteCommandesAchat(p);
      return prisma.pieceAchat.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT, include: INCLUDE_PIECE_ACHAT,
      });
    },
    () => colonnesPieceAchat(),
  ),

  "factures-achat": definir(
    { titre: "Factures fournisseurs", permission: "facture_fournisseur.lire" },
    (p) => {
      const { where, orderBy } = requeteFacturesAchat(p);
      return prisma.pieceAchat.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT, include: INCLUDE_PIECE_ACHAT,
      });
    },
    () => colonnesPieceAchat(),
  ),

  "depenses": definir(
    { titre: "Dépenses", permission: "depense.lire" },
    (p) => {
      const { where, orderBy } = requeteDepenses(p);
      return prisma.depense.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: {
          tiers: { select: { raisonSociale: true } },
          collaborateur: { select: { nom: true, prenom: true } },
          projet: { select: { nom: true } },
        },
      });
    },
    () => [
      { entete: "Numéro", valeur: (d) => d.numero },
      { entete: "Date", valeur: (d) => dateCsv(d.date) },
      { entete: "Objet", valeur: (d) => d.objet },
      {
        entete: "Catégorie",
        valeur: (d) => LIBELLE_CATEGORIE_DEPENSE[d.categorie] ?? d.categorie,
      },
      { entete: "Statut", valeur: (d) => LIBELLE_STATUT_DEPENSE[d.statut] ?? d.statut },
      { entete: "Fournisseur", valeur: (d) => d.tiers?.raisonSociale ?? "" },
      {
        entete: "Collaborateur",
        valeur: (d) => (d.collaborateur ? `${d.collaborateur.prenom} ${d.collaborateur.nom}` : ""),
      },
      { entete: "Projet", valeur: (d) => d.projet?.nom ?? "" },
      { entete: "Montant HT (F CFA)", valeur: (d) => d.montantHT },
      { entete: "TVA (F CFA)", valeur: (d) => d.montantTva },
      { entete: "Montant TTC (F CFA)", valeur: (d) => d.montantTTC },
    ],
  ),

  "tresorerie": definir(
    { titre: "Mouvements de trésorerie", permission: "mouvement.lire" },
    (p) => {
      const { where, orderBy } = requeteTresorerie(p);
      return prisma.mouvement.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: {
          compte: { select: { libelle: true } },
          tiers: { select: { raisonSociale: true } },
        },
      });
    },
    () => [
      { entete: "Numéro", valeur: (m) => m.numero },
      { entete: "Date", valeur: (m) => dateCsv(m.date) },
      { entete: "Libellé", valeur: (m) => m.libelle },
      { entete: "Sens", valeur: (m) => (m.sens === "ENTREE" ? "Entrée" : "Sortie") },
      {
        entete: "Nature",
        valeur: (m) => LIBELLE_NATURE_MOUVEMENT[m.nature] ?? m.nature,
      },
      { entete: "Compte", valeur: (m) => m.compte.libelle },
      { entete: "Tiers", valeur: (m) => m.tiers?.raisonSociale ?? "" },
      { entete: "Référence", valeur: (m) => m.reference ?? "" },
      { entete: "Montant (F CFA)", valeur: (m) => (m.sens === "ENTREE" ? m.montant : -m.montant) },
      { entete: "Annulé le", valeur: (m) => dateCsv(m.annuleLe) },
    ],
  ),

  "projets": definir(
    { titre: "Projets", permission: "projet.lire" },
    (p) => {
      const { where, orderBy } = requeteProjets(p);
      return prisma.projet.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: {
          client: { select: { raisonSociale: true } },
          _count: { select: { sites: true } },
        },
      });
    },
    () => [
      { entete: "Code", valeur: (p) => p.code },
      { entete: "Nom", valeur: (p) => p.nom },
      { entete: "Métier", valeur: (p) => LIBELLE_FAMILLE[p.famille as keyof typeof LIBELLE_FAMILLE] ?? p.famille },
      { entete: "Statut", valeur: (p) => LIBELLE_STATUT_PROJET[p.statut] ?? p.statut },
      { entete: "Client", valeur: (p) => p.client?.raisonSociale ?? "" },
      { entete: "Sites", valeur: (p) => p._count.sites },
      { entete: "Début", valeur: (p) => dateCsv(p.dateDebut) },
      { entete: "Fin prévue", valeur: (p) => dateCsv(p.dateFinPrevue) },
      { entete: "Avancement (%)", valeur: (p) => p.avancement },
      { entete: "Budget vente (F CFA)", valeur: (p) => p.budgetVente },
      { entete: "Budget coût (F CFA)", valeur: (p) => p.budgetCout },
    ],
  ),

  "documents": definir(
    { titre: "Documents", permission: "document.lire" },
    (p, session) => {
      const { where, orderBy } = requeteDocuments(p);
      // CA-03 : cloisonnement C3 / dossiers RH, même règle qu'en consultation unitaire.
      const whereFiltre = { AND: [where, filtreDocumentsAutorises(session)] };
      return prisma.document.findMany({
        where: whereFiltre, orderBy, take: MAX_LIGNES_EXPORT,
        include: {
          tiers: { select: { raisonSociale: true } },
          site: { select: { nom: true } },
          projet: { select: { nom: true } },
          collaborateur: { select: { nom: true, prenom: true } },
        },
      });
    },
    () => [
      { entete: "Nom", valeur: (d) => d.nom },
      {
        entete: "Catégorie",
        valeur: (d) => LIBELLE_CATEGORIE_DOCUMENT[d.categorie] ?? d.categorie,
      },
      {
        entete: "Confidentialité",
        valeur: (d) => LIBELLE_CONFIDENTIALITE[d.confidentialite] ?? d.confidentialite,
      },
      { entete: "Taille", valeur: (d) => formatOctets(d.tailleOctets) },
      { entete: "Tiers", valeur: (d) => d.tiers?.raisonSociale ?? "" },
      { entete: "Site", valeur: (d) => d.site?.nom ?? "" },
      { entete: "Projet", valeur: (d) => d.projet?.nom ?? "" },
      {
        entete: "Collaborateur",
        valeur: (d) => (d.collaborateur ? `${d.collaborateur.prenom} ${d.collaborateur.nom}` : ""),
      },
      { entete: "Ajouté le", valeur: (d) => dateCsv(d.creeLe) },
    ],
  ),

  "audit": definir(
    { titre: "Journal d'audit", permission: "audit.lire" },
    (p) => {
      const { where, orderBy } = requeteAudit(p);
      return prisma.journalAudit.findMany({ where, orderBy, take: MAX_LIGNES_EXPORT });
    },
    () => [
      { entete: "Horodatage", valeur: (e) => formatDateHeure(e.horodatage) },
      { entete: "Acteur", valeur: (e) => e.acteur },
      { entete: "Action", valeur: (e) => LIBELLE_ACTION_AUDIT[e.action as keyof typeof LIBELLE_ACTION_AUDIT] ?? e.action },
      { entete: "Entité", valeur: (e) => e.entite },
      { entete: "Identifiant", valeur: (e) => e.entiteId ?? "" },
      { entete: "Résumé", valeur: (e) => e.resume },
      { entete: "Adresse IP", valeur: (e) => e.adresseIp ?? "" },
    ],
  ),

  "absences": definir(
    { titre: "Absences et congés", permission: "absence.lire" },
    (p) => {
      const { where, orderBy } = requeteAbsences(p);
      return prisma.absence.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: { collaborateur: { select: { nom: true, prenom: true } } },
      });
    },
    () => [
      { entete: "Collaborateur", valeur: (a) => `${a.collaborateur.prenom} ${a.collaborateur.nom}` },
      { entete: "Type", valeur: (a) => LIBELLE_TYPE_ABSENCE[a.type] ?? a.type },
      { entete: "Début", valeur: (a) => dateCsv(a.dateDebut) },
      { entete: "Fin", valeur: (a) => dateCsv(a.dateFin) },
      { entete: "Nb jours", valeur: (a) => formatNombre(a.nbJours) },
      { entete: "Motif", valeur: (a) => a.motif ?? "" },
      { entete: "Statut", valeur: (a) => LIBELLE_STATUT_ABSENCE[a.statut] ?? a.statut },
      { entete: "Demandée le", valeur: (a) => dateCsv(a.creeLe) },
    ],
  ),

  "temps": definir(
    { titre: "Feuilles de temps", permission: "feuille_temps.lire" },
    (p) => {
      const { where, orderBy } = requeteTemps(p);
      return prisma.feuilleTemps.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: {
          collaborateur: { select: { nom: true, prenom: true } },
          projet: { select: { nom: true } },
        },
      });
    },
    () => [
      { entete: "Date", valeur: (t) => dateCsv(t.date) },
      { entete: "Collaborateur", valeur: (t) => `${t.collaborateur.prenom} ${t.collaborateur.nom}` },
      { entete: "Projet", valeur: (t) => t.projet?.nom ?? "" },
      { entete: "Durée (jours)", valeur: (t) => formatNombre(t.duree) },
      { entete: "Activité", valeur: (t) => t.activite ?? "" },
      { entete: "Description", valeur: (t) => t.description ?? "" },
    ],
  ),

  "incidents": definir(
    { titre: "Incidents QHSE", permission: "incident.lire" },
    async (p) => {
      const { where, orderBy } = requeteIncidents(p);
      const rows = await prisma.incident.findMany({ where, orderBy, take: MAX_LIGNES_EXPORT });
      const [sites, collabs] = await Promise.all([
        nomsSites(rows.map((r) => r.siteId)),
        nomsCollaborateurs(rows.map((r) => r.collaborateurId)),
      ]);
      return rows.map((r) => ({
        ...r,
        _site: r.siteId ? sites.get(r.siteId) ?? "" : "",
        _personne: r.collaborateurId ? collabs.get(r.collaborateurId) ?? "" : "",
      }));
    },
    () => [
      { entete: "Numéro", valeur: (i) => i.numero },
      { entete: "Date", valeur: (i) => dateCsv(i.date) },
      { entete: "Nature", valeur: (i) => LIBELLE_NATURE_INCIDENT[i.nature] ?? i.nature },
      { entete: "Gravité", valeur: (i) => LIBELLE_GRAVITE_INCIDENT[i.gravite] ?? i.gravite },
      { entete: "Titre", valeur: (i) => i.titre },
      { entete: "Statut", valeur: (i) => LIBELLE_STATUT_INCIDENT[i.statut] ?? i.statut },
      { entete: "Avec arrêt", valeur: (i) => ouiNon(i.avecArret) },
      { entete: "Site", valeur: (i) => i._site },
      { entete: "Personne", valeur: (i) => i._personne },
      { entete: "Description", valeur: (i) => i.description },
    ],
  ),

  "risques": definir(
    { titre: "Registre des risques", permission: "risque.lire" },
    async (p) => {
      const { where, orderBy } = requeteRisques(p);
      const rows = await prisma.risque.findMany({ where, orderBy, take: MAX_LIGNES_EXPORT });
      const sites = await nomsSites(rows.map((r) => r.siteId));
      return rows.map((r) => ({ ...r, _site: r.siteId ? sites.get(r.siteId) ?? "" : "" }));
    },
    () => [
      { entete: "Numéro", valeur: (r) => r.numero },
      { entete: "Libellé", valeur: (r) => r.libelle },
      { entete: "Catégorie", valeur: (r) => LIBELLE_CATEGORIE_RISQUE[r.categorie] ?? r.categorie },
      { entete: "Probabilité", valeur: (r) => r.probabilite },
      { entete: "Gravité", valeur: (r) => r.gravite },
      { entete: "Criticité", valeur: (r) => r.criticite },
      { entete: "Statut", valeur: (r) => LIBELLE_STATUT_RISQUE[r.statut] ?? r.statut },
      { entete: "Site", valeur: (r) => r._site },
      { entete: "Mesures", valeur: (r) => r.mesures ?? "" },
    ],
  ),

  "articles": definir(
    { titre: "Articles", permission: "article.lire" },
    async (p) => {
      const { where, orderBy } = requeteArticles(p);
      const [rows, stocks] = await Promise.all([
        prisma.article.findMany({ where, orderBy, take: MAX_LIGNES_EXPORT }),
        stocksParArticle(),
      ]);
      return rows.map((a) => {
        const stock = stocks.get(a.id) ?? 0;
        return { ...a, _stock: stock, _valeur: Math.round(stock * a.prixMoyen) };
      });
    },
    () => [
      { entete: "Code", valeur: (a) => a.code },
      { entete: "Libellé", valeur: (a) => a.libelle },
      { entete: "Catégorie", valeur: (a) => LIBELLE_CATEGORIE_ARTICLE[a.categorie] ?? a.categorie },
      { entete: "Unité", valeur: (a) => a.unite },
      { entete: "Stock mini", valeur: (a) => formatNombre(a.stockMini) },
      { entete: "Stock actuel", valeur: (a) => formatNombre(a._stock) },
      { entete: "Prix moyen (F CFA)", valeur: (a) => a.prixMoyen },
      { entete: "Valeur stock (F CFA)", valeur: (a) => a._valeur },
    ],
  ),

  "mouvements-stock": definir(
    { titre: "Mouvements de stock", permission: "mouvement_stock.lire" },
    (p) => {
      const { where, orderBy } = requeteMouvementsStock(p);
      return prisma.mouvementStock.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: {
          article: { select: { libelle: true, unite: true } },
          magasin: { select: { libelle: true } },
          magasinDest: { select: { libelle: true } },
        },
      });
    },
    () => [
      { entete: "Numéro", valeur: (m) => m.numero },
      { entete: "Date", valeur: (m) => dateCsv(m.date) },
      { entete: "Type", valeur: (m) => LIBELLE_TYPE_MOUVEMENT_STOCK[m.type] ?? m.type },
      { entete: "Article", valeur: (m) => m.article.libelle },
      { entete: "Quantité", valeur: (m) => formatNombre(m.quantite) },
      { entete: "Unité", valeur: (m) => m.article.unite },
      { entete: "Magasin", valeur: (m) => m.magasin.libelle },
      { entete: "Magasin dest.", valeur: (m) => m.magasinDest?.libelle ?? "" },
      { entete: "Prix unitaire (F CFA)", valeur: (m) => m.prixUnitaire ?? "" },
      { entete: "Référence", valeur: (m) => m.reference ?? "" },
      { entete: "Motif", valeur: (m) => m.motif ?? "" },
    ],
  ),

  "magasins": definir(
    { titre: "Magasins", permission: "article.lire" },
    () => {
      const { where, orderBy } = requeteMagasins();
      return prisma.magasin.findMany({ where, orderBy, take: MAX_LIGNES_EXPORT });
    },
    () => [
      { entete: "Code", valeur: (m) => m.code },
      { entete: "Libellé", valeur: (m) => m.libelle },
      { entete: "Type", valeur: (m) => LIBELLE_TYPE_MAGASIN[m.type] ?? m.type },
      { entete: "Adresse", valeur: (m) => m.adresse ?? "" },
    ],
  ),

  "ordres-travail": definir(
    { titre: "Ordres de travail", permission: "ordre_travail.lire" },
    async (p) => {
      const { where, orderBy } = requeteOrdresTravail(p);
      const rows = await prisma.ordreTravail.findMany({
        where, orderBy, take: MAX_LIGNES_EXPORT,
        include: { site: { select: { nom: true } }, projet: { select: { nom: true } } },
      });
      const responsables = await nomsCollaborateurs(rows.map((r) => r.responsableId));
      return rows.map((r) => ({
        ...r,
        _responsable: r.responsableId ? responsables.get(r.responsableId) ?? "" : "",
      }));
    },
    () => [
      { entete: "Numéro", valeur: (o) => o.numero },
      { entete: "Objet", valeur: (o) => o.objet },
      { entete: "Projet", valeur: (o) => o.projet?.nom ?? "" },
      { entete: "Site", valeur: (o) => o.site?.nom ?? "" },
      { entete: "Statut", valeur: (o) => LIBELLE_STATUT_OT[o.statut] ?? o.statut },
      { entete: "Responsable", valeur: (o) => o._responsable },
      { entete: "Planifiée", valeur: (o) => dateCsv(o.datePlanifiee) },
      { entete: "Réalisée", valeur: (o) => dateCsv(o.dateRealisation) },
      { entete: "Heures", valeur: (o) => (o.heuresPassees != null ? formatNombre(o.heuresPassees) : "") },
    ],
  ),
};

export function descripteurExport(entite: string): DescripteurExport | undefined {
  return Object.prototype.hasOwnProperty.call(REGISTRE_EXPORTS, entite)
    ? REGISTRE_EXPORTS[entite]
    : undefined;
}

export const ENTITES_EXPORTABLES = Object.keys(REGISTRE_EXPORTS);
