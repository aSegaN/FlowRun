import type { UtilisateurSession } from "@/lib/session";
import { peut, peutUneDe, moduleAccessible } from "@/lib/autorisation";

/**
 * Arborescence de navigation. Chaque entree declare le module et la
 * permission qui la conditionnent ; la barre laterale ne montre que ce que
 * l'utilisateur peut reellement ouvrir. Le masquage est un confort, pas une
 * protection : la page cible verifie a nouveau cote serveur.
 */

export type EntreeNavigation = {
  libelle: string;
  href: string;
  icone: string;
  moduleCode: string;
  /** Au moins une de ces permissions suffit. */
  permissions?: string[];
  /** Vrai si l'entree est active pour toute URL commencant par href. */
  prefixe?: boolean;
  /** Entree prevue mais non encore livree : affichee grisee avec la phase. */
  phase?: 2 | 3 | 4 | 5;
};

export type GroupeNavigation = {
  titre: string;
  entrees: EntreeNavigation[];
};

export const NAVIGATION: GroupeNavigation[] = [
  {
    titre: "Pilotage",
    entrees: [
      {
        libelle: "Tableau de bord",
        href: "/",
        icone: "LayoutDashboard",
        moduleCode: "administration",
      },
      {
        libelle: "Rapports",
        href: "/rapports",
        icone: "BarChart3",
        moduleCode: "rapports",
        permissions: ["rapport.lire"],
        prefixe: true,
      },
    ],
  },
  {
    titre: "Référentiels",
    entrees: [
      {
        libelle: "Clients et fournisseurs",
        href: "/tiers",
        icone: "Building2",
        moduleCode: "referentiels",
        permissions: ["tiers.lire"],
        prefixe: true,
      },
      {
        libelle: "Sites",
        href: "/sites",
        icone: "MapPin",
        moduleCode: "referentiels",
        permissions: ["site.lire"],
        prefixe: true,
      },
      {
        libelle: "Prestations",
        href: "/prestations",
        icone: "ListChecks",
        moduleCode: "referentiels",
        permissions: ["prestation.lire"],
        prefixe: true,
      },
      {
        libelle: "Équipements",
        href: "/equipements",
        icone: "Wrench",
        moduleCode: "referentiels",
        permissions: ["equipement.lire"],
        prefixe: true,
      },
      {
        libelle: "Collaborateurs",
        href: "/collaborateurs",
        icone: "Users",
        moduleCode: "referentiels",
        permissions: ["collaborateur.lire"],
        prefixe: true,
      },
    ],
  },
  {
    titre: "Activité",
    entrees: [
      {
        libelle: "Projets",
        href: "/projets",
        icone: "FolderKanban",
        moduleCode: "projets",
        permissions: ["projet.lire"],
        prefixe: true,
      },
      {
        libelle: "Ordres de travail",
        href: "/ordres-travail",
        icone: "HardHat",
        moduleCode: "projets",
        permissions: ["ordre_travail.lire"],
        prefixe: true,
      },
      {
        libelle: "Documents",
        href: "/documents",
        icone: "FolderOpen",
        moduleCode: "documents",
        permissions: ["document.lire"],
        prefixe: true,
      },
    ],
  },
  {
    titre: "Commercial et finances",
    entrees: [
      {
        libelle: "Devis et proformas",
        href: "/commercial/devis",
        icone: "FileText",
        moduleCode: "commercial",
        permissions: ["devis.lire"],
        prefixe: true,
      },
      {
        libelle: "Commandes clients",
        href: "/commercial/commandes",
        icone: "ClipboardList",
        moduleCode: "commercial",
        permissions: ["commande_client.lire"],
        prefixe: true,
      },
      {
        libelle: "Factures clients",
        href: "/commercial/factures",
        icone: "Receipt",
        moduleCode: "commercial",
        permissions: ["facture.lire"],
        prefixe: true,
      },
      {
        libelle: "Pilotage financier",
        href: "/finances",
        icone: "ChartNoAxesCombined",
        moduleCode: "finances",
        permissions: ["mouvement.lire", "budget.lire"],
      },
      {
        libelle: "Trésorerie",
        href: "/finances/tresorerie",
        icone: "Wallet",
        moduleCode: "finances",
        permissions: ["mouvement.lire"],
        prefixe: true,
      },
      {
        libelle: "Dépenses",
        href: "/finances/depenses",
        icone: "ReceiptText",
        moduleCode: "finances",
        permissions: ["depense.lire"],
        prefixe: true,
      },
      {
        libelle: "Achats",
        href: "/achats",
        icone: "ShoppingCart",
        moduleCode: "achats",
        permissions: ["demande_achat.lire", "commande_fournisseur.lire", "facture_fournisseur.lire"],
        prefixe: true,
      },
    ],
  },
  {
    titre: "Transverse",
    entrees: [
      {
        libelle: "Ressources humaines",
        href: "/rh",
        icone: "UserCog",
        moduleCode: "rh",
        permissions: ["dossier_rh.lire", "feuille_temps.lire", "absence.lire"],
        prefixe: true,
      },
      {
        libelle: "QHSE",
        href: "/qhse",
        icone: "ShieldCheck",
        moduleCode: "qhse",
        permissions: ["incident.lire", "risque.lire"],
        prefixe: true,
      },
      {
        libelle: "Stocks",
        href: "/stocks",
        icone: "Package",
        moduleCode: "stocks",
        permissions: ["article.lire", "mouvement_stock.lire"],
        prefixe: true,
      },
    ],
  },
  {
    titre: "Administration",
    entrees: [
      {
        libelle: "Société",
        href: "/administration/societe",
        icone: "Landmark",
        moduleCode: "administration",
        permissions: ["societe.lire"],
      },
      {
        libelle: "Utilisateurs",
        href: "/administration/utilisateurs",
        icone: "UserRound",
        moduleCode: "administration",
        permissions: ["utilisateur.lire"],
        prefixe: true,
      },
      {
        libelle: "Rôles et permissions",
        href: "/administration/roles",
        icone: "KeyRound",
        moduleCode: "administration",
        permissions: ["role.lire"],
        prefixe: true,
      },
      {
        libelle: "Modules",
        href: "/administration/modules",
        icone: "ToggleRight",
        moduleCode: "administration",
        permissions: ["module.lire"],
      },
      {
        libelle: "Journal d'audit",
        href: "/administration/audit",
        icone: "ScrollText",
        moduleCode: "administration",
        permissions: ["audit.lire"],
      },
      {
        libelle: "Sauvegardes",
        href: "/administration/sauvegardes",
        icone: "DatabaseBackup",
        moduleCode: "administration",
        permissions: ["sauvegarde.lire"],
      },
    ],
  },
];

/** Filtre l'arborescence selon les modules et permissions de la session. */
export function navigationVisible(session: UtilisateurSession | null): GroupeNavigation[] {
  if (!session) return [];
  return NAVIGATION.map((groupe) => ({
    titre: groupe.titre,
    entrees: groupe.entrees.filter((entree) => {
      if (!moduleAccessible(session, entree.moduleCode)) return false;
      if (!entree.permissions || entree.permissions.length === 0) return true;
      return peutUneDe(session, entree.permissions);
    }),
  })).filter((groupe) => groupe.entrees.length > 0);
}

export { peut };
