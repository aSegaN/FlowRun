/**
 * Catalogue de reference : modules, ressources, permissions, roles.
 * Source unique de verite, consommee par le seed (ecriture en base) et par
 * l'interface (libelles). Toute verification d'acces lit la base, jamais ce
 * fichier : il decrit, il n'autorise pas.
 */

export const ACTIONS = [
  "lire",
  "creer",
  "modifier",
  "valider",
  "annuler",
  "exporter",
  "administrer",
] as const;
export type Action = (typeof ACTIONS)[number];

export const LIBELLE_ACTION: Record<Action, string> = {
  lire: "Consulter",
  creer: "Creer",
  modifier: "Modifier",
  valider: "Valider",
  annuler: "Annuler",
  exporter: "Exporter",
  administrer: "Administrer",
};

export type DefinitionModule = {
  code: string;
  libelle: string;
  description: string;
  icone: string;
  rang: number;
  noyau?: boolean;
  dependances?: string[];
};

export const MODULES: DefinitionModule[] = [
  {
    code: "administration",
    libelle: "Administration",
    description:
      "Paramètrès de la société, utilisateurs, rôles, permissions, modules, journal d'audit et sauvegardes.",
    icone: "Settings",
    rang: 10,
    noyau: true,
  },
  {
    code: "referentiels",
    libelle: "Référentiels",
    description:
      "Clients, fournisseurs, partenaires, contacts, sites, catalogue de prestations et équipements.",
    icone: "Library",
    rang: 20,
    noyau: true,
    dependances: ["administration"],
  },
  {
    code: "documents",
    libelle: "Documents",
    description:
      "Gestion documentaire centralisee, rattachee aux tiers, sites, projets et collaborateurs.",
    icone: "FolderOpen",
    rang: 30,
    dependances: ["administration"],
  },
  {
    code: "commercial",
    libelle: "Commercial",
    description:
      "Opportunites, devis et proformas, commandes clients, facturation, avoirs et encaissements.",
    icone: "Handshake",
    rang: 40,
    dependances: ["referentiels"],
  },
  {
    code: "achats",
    libelle: "Achats",
    description:
      "Demandes d'achat, circuits d'approbation, commandes fournisseurs, factures et réceptions.",
    icone: "ShoppingCart",
    rang: 50,
    dependances: ["referentiels"],
  },
  {
    code: "finances",
    libelle: "Finances",
    description:
      "Journaux banque, caisse et mobile money, paiements, dépenses, trésorerie, budgets et rentabilite.",
    icone: "Wallet",
    rang: 60,
    dependances: ["referentiels"],
  },
  {
    code: "rapports",
    libelle: "Rapports",
    description:
      "Tableaux de bord analytiques consolidés : performance et rentabilite des projets, finances et commercial.",
    icone: "BarChart3",
    rang: 65,
    dependances: ["referentiels"],
  },
  {
    code: "projets",
    libelle: "Projets",
    description:
      "Projets multisites, activités, jalons, ressources, ordres de travail, PV de réception et marges.",
    icone: "FolderKanban",
    rang: 70,
    dependances: ["referentiels"],
  },
  {
    code: "rh",
    libelle: "Ressources humaines",
    description:
      "Dossiers du personnel, contrats, présences, congés, feuilles de temps, compétences et évaluations.",
    icone: "Users",
    rang: 80,
    dependances: ["referentiels"],
  },
  {
    code: "qhse",
    libelle: "QHSE",
    description:
      "Risques, inspections, incidents, non-conformités, plans d'actions, EPI et documentation ISO 9001.",
    icone: "ShieldCheck",
    rang: 90,
    dependances: ["referentiels"],
  },
  {
    code: "stocks",
    libelle: "Stocks et équipements",
    description:
      "Articles, magasins, entrées et sorties, transferts, inventaires, valorisation et affectations.",
    icone: "Package",
    rang: 100,
    dependances: ["referentiels"],
  },
];

export type DefinitionRessource = {
  code: string;
  libelle: string;
  moduleCode: string;
  actions: Action[];
};

/** Ressources protegees par une permission. */
export const RESSOURCES: DefinitionRessource[] = [
  // --- administration ---
  { code: "societe", libelle: "Paramètrès société", moduleCode: "administration", actions: ["lire", "modifier"] },
  { code: "utilisateur", libelle: "Utilisateurs", moduleCode: "administration", actions: ["lire", "creer", "modifier", "annuler", "administrer"] },
  { code: "role", libelle: "Rôles et permissions", moduleCode: "administration", actions: ["lire", "creer", "modifier", "annuler", "administrer"] },
  { code: "module", libelle: "Activation des modules", moduleCode: "administration", actions: ["lire", "administrer"] },
  { code: "audit", libelle: "Journal d'audit", moduleCode: "administration", actions: ["lire", "exporter"] },
  { code: "sauvegarde", libelle: "Sauvegarde et restauration", moduleCode: "administration", actions: ["lire", "administrer"] },

  // --- referentiels ---
  { code: "tiers", libelle: "Clients, fournisseurs, partenaires", moduleCode: "referentiels", actions: ["lire", "creer", "modifier", "annuler", "exporter"] },
  { code: "contact", libelle: "Contacts", moduleCode: "referentiels", actions: ["lire", "creer", "modifier", "annuler"] },
  { code: "site", libelle: "Sites", moduleCode: "referentiels", actions: ["lire", "creer", "modifier", "annuler", "exporter"] },
  { code: "prestation", libelle: "Catalogue de prestations", moduleCode: "referentiels", actions: ["lire", "creer", "modifier", "annuler", "exporter"] },
  { code: "equipement", libelle: "Équipements", moduleCode: "referentiels", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "collaborateur", libelle: "Collaborateurs", moduleCode: "referentiels", actions: ["lire", "creer", "modifier", "annuler", "exporter"] },

  // --- documents ---
  // « administrer » ouvre en plus les documents classes C3 (secret).
  { code: "document", libelle: "Documents", moduleCode: "documents", actions: ["lire", "creer", "modifier", "annuler", "exporter", "administrer"] },

  // --- commercial ---
  { code: "opportunite", libelle: "Opportunites", moduleCode: "commercial", actions: ["lire", "creer", "modifier", "annuler"] },
  { code: "devis", libelle: "Devis et proformas", moduleCode: "commercial", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "commande_client", libelle: "Commandes clients", moduleCode: "commercial", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "facture", libelle: "Factures clients", moduleCode: "commercial", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "encaissement", libelle: "Encaissements", moduleCode: "commercial", actions: ["lire", "creer", "modifier", "valider", "annuler"] },

  // --- achats ---
  { code: "demande_achat", libelle: "Demandes d'achat", moduleCode: "achats", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "commande_fournisseur", libelle: "Commandes fournisseurs", moduleCode: "achats", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "facture_fournisseur", libelle: "Factures fournisseurs", moduleCode: "achats", actions: ["lire", "creer", "modifier", "valider", "annuler"] },

  // --- finances ---
  { code: "compte", libelle: "Comptes de trésorerie", moduleCode: "finances", actions: ["lire", "creer", "modifier", "annuler"] },
  { code: "mouvement", libelle: "Mouvements de trésorerie", moduleCode: "finances", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "depense", libelle: "Dépenses et notes de frais", moduleCode: "finances", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "budget", libelle: "Budgets et prévisions", moduleCode: "finances", actions: ["lire", "creer", "modifier", "valider", "exporter"] },

  // --- rapports ---
  { code: "rapport", libelle: "Rapports et analyses", moduleCode: "rapports", actions: ["lire", "exporter"] },

  // --- projets ---
  { code: "projet", libelle: "Projets", moduleCode: "projets", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "activite", libelle: "Activités et jalons", moduleCode: "projets", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "ordre_travail", libelle: "Ordres de travail", moduleCode: "projets", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "pv_reception", libelle: "PV de réception", moduleCode: "projets", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },

  // --- rh ---
  { code: "dossier_rh", libelle: "Dossiers du personnel", moduleCode: "rh", actions: ["lire", "creer", "modifier", "annuler", "exporter"] },
  { code: "absence", libelle: "Présences, absences et congés", moduleCode: "rh", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "feuille_temps", libelle: "Feuilles de temps", moduleCode: "rh", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },

  // --- qhse ---
  { code: "risque", libelle: "Registre des risques", moduleCode: "qhse", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "incident", libelle: "Incidents et accidents", moduleCode: "qhse", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "inspection", libelle: "Inspections et audits", moduleCode: "qhse", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
  { code: "action_corrective", libelle: "Plans d'actions", moduleCode: "qhse", actions: ["lire", "creer", "modifier", "valider", "annuler"] },

  // --- stocks ---
  { code: "article", libelle: "Articles", moduleCode: "stocks", actions: ["lire", "creer", "modifier", "annuler", "exporter"] },
  { code: "mouvement_stock", libelle: "Mouvements de stock", moduleCode: "stocks", actions: ["lire", "creer", "modifier", "valider", "annuler", "exporter"] },
  { code: "inventaire", libelle: "Inventaires", moduleCode: "stocks", actions: ["lire", "creer", "modifier", "valider", "annuler"] },
];

export function toutesLesPermissions() {
  return RESSOURCES.flatMap((r) =>
    r.actions.map((a) => ({
      code: `${r.code}.${a}`,
      ressource: r.code,
      action: a,
      moduleCode: r.moduleCode,
      libelle: `${LIBELLE_ACTION[a]} — ${r.libelle}`,
    })),
  );
}

export type DefinitionRole = {
  code: string;
  libelle: string;
  description: string;
  rang: number;
  /** "*" = toutes les permissions. Sinon liste de codes ou motifs "ressource.*". */
  permissions: string[];
};

export const ROLES: DefinitionRole[] = [
  {
    code: "SUPER_ADMIN",
    libelle: "Super administrateur",
    description:
      "Accès intégral, y compris le paramétrage des modules, des rôles et la restauration des sauvegardes.",
    rang: 10,
    permissions: ["*"],
  },
  {
    code: "DIRECTION",
    libelle: "Direction générale",
    description:
      "Vue consolidée sur toute l'entreprise, validation des engagements et des pièces commerciales.",
    rang: 20,
    permissions: [
      "societe.lire", "utilisateur.lire", "audit.lire", "audit.exporter", "module.lire",
      "tiers.*", "contact.*", "site.*", "prestation.*", "equipement.*", "collaborateur.lire",
      "document.*",
      "opportunite.*", "devis.*", "commande_client.*", "facture.*", "encaissement.*",
      "demande_achat.*", "commande_fournisseur.*", "facture_fournisseur.*",
      "compte.lire", "mouvement.lire", "mouvement.valider", "mouvement.exporter",
      "depense.lire", "depense.valider", "budget.*",
      "rapport.*",
      "projet.*", "activite.*", "ordre_travail.*", "pv_reception.*",
      "dossier_rh.lire", "absence.lire", "absence.valider", "feuille_temps.lire", "feuille_temps.valider",
      "risque.lire", "incident.*", "inspection.lire", "action_corrective.*",
      "article.lire", "mouvement_stock.lire", "inventaire.lire",
    ],
  },
  {
    code: "FINANCE",
    libelle: "Finance et comptabilité",
    description:
      "Trésorerie, facturation, recouvrement, dépenses et budgets. Ne valide pas les engagements d'achat.",
    rang: 30,
    permissions: [
      "societe.lire",
      "tiers.lire", "tiers.creer", "tiers.modifier", "tiers.exporter",
      "contact.lire", "site.lire", "prestation.lire", "collaborateur.lire",
      "document.lire", "document.creer", "document.exporter",
      "devis.lire", "commande_client.lire",
      "facture.*", "encaissement.*",
      "demande_achat.lire", "commande_fournisseur.lire",
      "facture_fournisseur.lire", "facture_fournisseur.creer", "facture_fournisseur.modifier",
      "compte.*", "mouvement.*", "depense.*", "budget.*",
      "rapport.lire", "rapport.exporter",
      "projet.lire", "feuille_temps.lire", "feuille_temps.exporter",
    ],
  },
  {
    code: "COMMERCIAL",
    libelle: "Commercial",
    description:
      "Prospection, devis, commandes et suivi client. Émet les pièces mais ne les valide pas seul.",
    rang: 40,
    permissions: [
      "tiers.lire", "tiers.creer", "tiers.modifier", "tiers.exporter",
      "contact.*", "site.lire", "site.creer", "site.modifier",
      "prestation.lire", "collaborateur.lire",
      "document.lire", "document.creer", "document.exporter",
      "opportunite.*",
      "devis.lire", "devis.creer", "devis.modifier", "devis.exporter",
      "commande_client.lire", "commande_client.creer", "commande_client.modifier", "commande_client.exporter",
      "facture.lire", "facture.creer", "facture.exporter",
      "encaissement.lire",
      "rapport.lire",
      "projet.lire",
    ],
  },
  {
    code: "CHEF_PROJET",
    libelle: "Chef de projet",
    description:
      "Pilotage des projets multisites : planification, ressources, avancement, réceptions et coûts.",
    rang: 50,
    permissions: [
      "tiers.lire", "contact.lire", "site.*", "prestation.lire",
      "equipement.lire", "equipement.modifier", "equipement.valider", "collaborateur.lire",
      "document.lire", "document.creer", "document.modifier", "document.exporter",
      "devis.lire", "commande_client.lire", "facture.lire",
      "demande_achat.lire", "demande_achat.creer", "demande_achat.modifier",
      "commande_fournisseur.lire",
      "projet.*", "activite.*", "ordre_travail.*", "pv_reception.*",
      "feuille_temps.lire", "feuille_temps.valider",
      "risque.lire", "incident.lire", "incident.creer", "action_corrective.lire", "action_corrective.creer",
      "article.lire", "mouvement_stock.lire", "mouvement_stock.creer",
      "budget.lire", "rapport.lire",
    ],
  },
  {
    code: "OPERATIONS",
    libelle: "Opérations et terrain",
    description:
      "Exécution des interventions : ordres de travail, rapports, consommations de stock et incidents.",
    rang: 60,
    permissions: [
      "tiers.lire", "site.lire", "prestation.lire", "equipement.lire",
      "document.lire", "document.creer",
      "projet.lire", "activite.lire", "activite.modifier",
      "ordre_travail.lire", "ordre_travail.creer", "ordre_travail.modifier",
      "pv_reception.lire", "pv_reception.creer",
      "demande_achat.lire", "demande_achat.creer",
      "feuille_temps.lire", "feuille_temps.creer", "feuille_temps.modifier",
      "incident.lire", "incident.creer", "risque.lire",
      "article.lire", "mouvement_stock.lire", "mouvement_stock.creer",
    ],
  },
  {
    code: "RH",
    libelle: "Ressources humaines",
    description:
      "Dossiers du personnel, contrats, absences, congés, compétences et feuilles de temps.",
    rang: 70,
    permissions: [
      "collaborateur.*", "utilisateur.lire",
      "document.lire", "document.creer", "document.modifier", "document.exporter",
      "dossier_rh.*", "absence.*", "feuille_temps.*",
      "projet.lire", "site.lire",
    ],
  },
  {
    code: "QHSE",
    libelle: "QHSE",
    description:
      "Risques, inspections, incidents, non-conformités, plans d'actions, EPI et documentation qualité.",
    rang: 80,
    permissions: [
      "tiers.lire", "site.lire", "collaborateur.lire",
      "equipement.lire", "equipement.modifier", "equipement.valider",
      "document.*",
      "projet.lire", "activite.lire", "ordre_travail.lire",
      "risque.*", "incident.*", "inspection.*", "action_corrective.*",
    ],
  },
  {
    code: "COLLABORATEUR",
    libelle: "Collaborateur",
    description:
      "Accès de base : consultation des référentiels, saisie de ses temps et déclaration d'incidents.",
    rang: 90,
    permissions: [
      "tiers.lire", "site.lire", "prestation.lire", "document.lire",
      "projet.lire", "activite.lire", "ordre_travail.lire",
      "feuille_temps.lire", "feuille_temps.creer",
      "absence.lire", "absence.creer",
      "incident.lire", "incident.creer",
    ],
  },
];

/** Developpe "*" et "ressource.*" en codes de permission concrets. */
export function resoudrePermissions(motifs: string[]): string[] {
  const toutes = toutesLesPermissions().map((p) => p.code);
  if (motifs.includes("*")) return toutes;
  const resultat = new Set<string>();
  for (const motif of motifs) {
    if (motif.endsWith(".*")) {
      const prefixe = `${motif.slice(0, -1)}`;
      toutes.filter((c) => c.startsWith(prefixe)).forEach((c) => resultat.add(c));
    } else if (toutes.includes(motif)) {
      resultat.add(motif);
    }
  }
  return [...resultat];
}
