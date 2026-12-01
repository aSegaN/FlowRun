import { z } from "zod";

/**
 * Schemas de validation — unique source de verite pour les regles de saisie.
 * Les actions serveur valident systematiquement avec ces schemas : une donnee
 * qui n'a pas traverse un schema n'entre jamais en base.
 */

export const texteCourt = z.string().trim().max(200);
export const texteLong = z.string().trim().max(5000);

const videEnNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

/**
 * Plancher de confidentialite pour une piece de dossier RH : un document
 * rattache a un collaborateur est releve a C2 au minimum (consultations
 * tracees), completant le controle d'acces RH cote service de documents. (AUD-004)
 */
export function confidentialiteDossierRh(
  collaborateurId: string | null | undefined,
  confidentialite: string,
): string {
  if (collaborateurId && (confidentialite === "C0" || confidentialite === "C1")) return "C2";
  return confidentialite;
}

export const optionnel = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(videEnNull, schema.nullable().optional());

/** Montant en francs CFA : entier positif, pas de centime. */
export const montantXof = z.coerce
  .number({ error: "Montant invalide." })
  .int("Le franc CFA ne se divise pas : saisissez un montant entier.")
  .min(0, "Le montant ne peut pas être negatif.")
  .max(999_999_999_999, "Montant hors limite.");

export const quantite = z.coerce
  .number({ error: "Quantité invalide." })
  .min(0, "La quantité ne peut pas être negative.")
  .max(1_000_000);

export const pourcentage = z.coerce.number().int().min(0).max(100);

/** Telephone senegalais : 9 chiffres, eventuellement prefixe +221. */
export const telephoneSenegal = z
  .string()
  .trim()
  .regex(/^(\+?221)?[\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}$/, "Numéro attendu au format 77 123 45 67.");

/** NINEA : 9 chiffres, suffixe etablissement optionnel (ex. 013563590 1D1). */
export const ninea = z
  .string()
  .trim()
  .regex(/^\d{9}(\s?[0-9A-Z]{3})?$/i, "NINEA attendu : 9 chiffres, suffixe établissement facultatif.");

/** RCCM OHADA : SN.DKR.2026.A.46350 */
export const rccm = z
  .string()
  .trim()
  .regex(/^[A-Z]{2}\.[A-Z]{3}\.\d{4}\.[A-Z]\.\d{1,8}$/i, "RCCM attendu au format SN.DKR.2026.A.46350.");

// ---------------------------------------------------------------------------
// Connexion et compte
// ---------------------------------------------------------------------------

export const schemaConnexion = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  motDePasse: z.string().min(1, "Mot de passe requis."),
});

export const schemaChangementMotDePasse = z
  .object({
    motDePasseActuel: z.string().min(1, "Mot de passe actuel requis."),
    nouveauMotDePasse: z.string().min(10, "Au moins 10 caracteres."),
    confirmation: z.string(),
  })
  .refine((d) => d.nouveauMotDePasse === d.confirmation, {
    message: "La confirmation ne correspond pas.",
    path: ["confirmation"],
  });

// ---------------------------------------------------------------------------
// Utilisateurs et roles
// ---------------------------------------------------------------------------

export const schemaUtilisateur = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  nom: z.string().trim().min(2, "Nom requis.").max(100),
  prenom: z.string().trim().min(2, "Prenom requis.").max(100),
  telephone: optionnel(z.string().trim().max(30)),
  fonction: optionnel(texteCourt),
  actif: z.coerce.boolean().default(true),
  roles: z.array(z.string()).min(1, "Attribuez au moins un rôle."),
});

export const schemaRole = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9_]{2,39}$/, "Code en majuscules, lettres chiffres et tirets bas."),
  libelle: z.string().trim().min(3, "Libelle requis.").max(80),
  description: optionnel(texteLong),
  permissions: z.array(z.string()).default([]),
});

// ---------------------------------------------------------------------------
// Societe
// ---------------------------------------------------------------------------

export const schemaSociete = z.object({
  raisonSociale: z.string().trim().min(2, "Raison sociale requise.").max(200),
  nomCommercial: z.string().trim().min(2, "Nom commercial requis.").max(200),
  formeJuridique: optionnel(texteCourt),
  ninea: optionnel(ninea),
  rccm: optionnel(rccm),
  adresse: optionnel(texteCourt),
  commune: optionnel(texteCourt),
  departement: optionnel(texteCourt),
  region: optionnel(texteCourt),
  pays: z.string().trim().default("Senegal"),
  telephone: optionnel(telephoneSenegal),
  email: optionnel(z.string().trim().toLowerCase().email("Adresse e-mail invalide.")),
  siteWeb: optionnel(z.string().trim().max(200)),
  assujettiTva: z.coerce.boolean().default(false),
  tauxTva: z.coerce.number().min(0).max(100).default(18),
  mentionFranchise: optionnel(texteLong),
  delaiPaiementJours: z.coerce.number().int().min(0).max(365).default(30),
  conditionsDevis: optionnel(texteLong),
  piedDePage: optionnel(texteLong),
});

// ---------------------------------------------------------------------------
// Referentiels
// ---------------------------------------------------------------------------

export const NATURES_TIERS = ["CLIENT", "FOURNISSEUR", "PARTENAIRE", "SOUS_TRAITANT"] as const;
export const LIBELLE_NATURE_TIERS: Record<string, string> = {
  CLIENT: "Client",
  FOURNISSEUR: "Fournisseur",
  PARTENAIRE: "Partenaire",
  SOUS_TRAITANT: "Sous-traitant",
};

/**
 * Formes juridiques usuelles au Sénégal. Selon la forme, le NINEA et/ou le
 * RCCM deviennent obligatoires : une société commerciale (SARL, SA, GIE…) doit
 * porter les deux ; une association ou une coopérative a un NINEA mais pas de
 * RCCM ; un particulier ou un établissement public n'est tenu à aucun des deux.
 * Quand ils sont saisis, le format reste contrôlé (suffixe du NINEA compris).
 */
export const FORMES_JURIDIQUES = [
  "PARTICULIER",
  "ENTREPRISE_INDIVIDUELLE",
  "GIE",
  "SARL",
  "SUARL",
  "SA",
  "SAS",
  "SNC",
  "ASSOCIATION",
  "ONG",
  "COOPERATIVE",
  "ETABLISSEMENT_PUBLIC",
  "SUCCURSALE",
  "AUTRE",
] as const;

export const LIBELLE_FORME_JURIDIQUE: Record<string, string> = {
  PARTICULIER: "Particulier (personne physique)",
  ENTREPRISE_INDIVIDUELLE: "Entreprise individuelle (EI)",
  GIE: "Groupement d'intérêt économique (GIE)",
  SARL: "SARL",
  SUARL: "SARL unipersonnelle (SUARL)",
  SA: "Société anonyme (SA)",
  SAS: "Société par actions simplifiée (SAS)",
  SNC: "Société en nom collectif (SNC)",
  ASSOCIATION: "Association",
  ONG: "ONG",
  COOPERATIVE: "Coopérative",
  ETABLISSEMENT_PUBLIC: "Établissement / organisme public",
  SUCCURSALE: "Succursale",
  AUTRE: "Autre",
  // Valeurs héritées, conservées pour les tiers déjà enregistrés.
  PERSONNE_MORALE: "Personne morale",
  PERSONNE_PHYSIQUE: "Personne physique",
};

/** Exigence du NINEA / RCCM par forme juridique. */
export const EXIGENCE_IDENTIFIANTS: Record<string, { ninea: boolean; rccm: boolean }> = {
  PARTICULIER: { ninea: false, rccm: false },
  ENTREPRISE_INDIVIDUELLE: { ninea: true, rccm: true },
  GIE: { ninea: true, rccm: true },
  SARL: { ninea: true, rccm: true },
  SUARL: { ninea: true, rccm: true },
  SA: { ninea: true, rccm: true },
  SAS: { ninea: true, rccm: true },
  SNC: { ninea: true, rccm: true },
  ASSOCIATION: { ninea: true, rccm: false },
  ONG: { ninea: true, rccm: false },
  COOPERATIVE: { ninea: true, rccm: false },
  ETABLISSEMENT_PUBLIC: { ninea: false, rccm: false },
  SUCCURSALE: { ninea: true, rccm: true },
  AUTRE: { ninea: false, rccm: false },
};

export function exigenceIdentifiants(forme: string): { ninea: boolean; rccm: boolean } {
  return EXIGENCE_IDENTIFIANTS[forme] ?? { ninea: false, rccm: false };
}

export const schemaTiers = z
  .object({
    natures: z.array(z.enum(NATURES_TIERS)).min(1, "Choisissez au moins une nature."),
    raisonSociale: z.string().trim().min(2, "Raison sociale requise.").max(200),
    sigle: optionnel(z.string().trim().max(40)),
    formeJuridique: z
      .enum([...FORMES_JURIDIQUES, "PERSONNE_MORALE", "PERSONNE_PHYSIQUE"])
      .default("SARL"),
    ninea: optionnel(ninea),
    rccm: optionnel(rccm),
    secteur: optionnel(texteCourt),
    adresse: optionnel(texteCourt),
    ville: optionnel(texteCourt),
    region: optionnel(texteCourt),
    pays: z.string().trim().default("Senegal"),
    telephone: optionnel(z.string().trim().max(30)),
    // E-mail désormais obligatoire pour tout tiers (client, fournisseur, etc.).
    email: z.string().trim().toLowerCase().email("Adresse e-mail obligatoire et valide."),
    siteWeb: optionnel(z.string().trim().max(200)),
    delaiPaiementJours: optionnel(z.coerce.number().int().min(0).max(365)),
    plafondCredit: optionnel(montantXof),
    assujettiTva: z.coerce.boolean().default(true),
    notes: optionnel(texteLong),
    // Personne à contacter obligatoire.
    contactNom: z.string().trim().min(2, "Nom de la personne à contacter requis.").max(100),
    contactPrenom: optionnel(z.string().trim().max(100)),
    contactFonction: optionnel(texteCourt),
    contactTelephone: optionnel(z.string().trim().max(30)),
    contactEmail: optionnel(z.string().trim().toLowerCase().email("Adresse e-mail invalide.")),
  })
  .superRefine((v, ctx) => {
    const exigence = exigenceIdentifiants(v.formeJuridique);
    if (exigence.ninea && !v.ninea) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ninea"], message: "NINEA obligatoire pour cette forme juridique." });
    }
    if (exigence.rccm && !v.rccm) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["rccm"], message: "RCCM obligatoire pour cette forme juridique." });
    }
  });

export const schemaContact = z.object({
  tiersId: z.string().min(1, "Tiers requis."),
  civilite: optionnel(z.enum(["M.", "Mme"])),
  nom: z.string().trim().min(2, "Nom requis.").max(100),
  prenom: optionnel(z.string().trim().max(100)),
  fonction: optionnel(texteCourt),
  telephone: optionnel(z.string().trim().max(30)),
  email: optionnel(z.string().trim().toLowerCase().email("Adresse e-mail invalide.")),
  principal: z.coerce.boolean().default(false),
  notes: optionnel(texteLong),
});

export const TYPES_SITE = ["TELECOM", "BATIMENT", "CENTRALE", "DEPOT", "BUREAU", "AUTRE"] as const;
export const LIBELLE_TYPE_SITE: Record<string, string> = {
  TELECOM: "Site télécom",
  BATIMENT: "Batiment / chantier",
  CENTRALE: "Centrale / atelier d'énergie",
  DEPOT: "Depot",
  BUREAU: "Bureau",
  AUTRE: "Autre",
};

/** Appartenance d'un site : propre (FLOW NRG) ou exploité pour un client. */
export const APPARTENANCES_SITE = ["PROPRE", "CLIENT"] as const;
export const LIBELLE_APPARTENANCE_SITE: Record<string, string> = {
  PROPRE: "Site de FLOW NRG (propre)",
  CLIENT: "Site d'un client",
};

export const schemaSite = z
  .object({
    code: optionnel(z.string().trim().max(40)),
    nom: z.string().trim().min(2, "Nom du site requis.").max(200),
    type: z.enum(TYPES_SITE).default("AUTRE"),
    appartenance: z.enum(APPARTENANCES_SITE).default("CLIENT"),
    clientId: optionnel(z.string()),
    adresse: optionnel(texteCourt),
    ville: optionnel(texteCourt),
    region: optionnel(texteCourt),
    latitude: optionnel(z.coerce.number().min(-90).max(90)),
    longitude: optionnel(z.coerce.number().min(-180).max(180)),
    acces: optionnel(texteLong),
    notes: optionnel(texteLong),
  })
  .superRefine((v, ctx) => {
    // Un site qui n'appartient pas à FLOW NRG doit être rattaché à un client
    // (et à un seul : le modèle ne porte qu'un clientId).
    if (v.appartenance === "CLIENT" && !v.clientId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["clientId"],
        message: "Un site qui ne vous appartient pas doit être rattaché à un client.",
      });
    }
  });

export const FAMILLES = [
  "TELECOM",
  "BTP",
  "GENIE_CIVIL",
  "ENERGIE",
  "TRANSPORT",
  "COMMERCE",
  "CONSEIL",
  "AUTRE",
] as const;
export const LIBELLE_FAMILLE: Record<string, string> = {
  TELECOM: "Télécoms",
  BTP: "Bâtiment et travaux publics",
  GENIE_CIVIL: "Génie civil",
  ENERGIE: "Énergie et renouvelable",
  TRANSPORT: "Transport routier",
  COMMERCE: "Commerce et import-export",
  CONSEIL: "Conseil et consultance",
  AUTRE: "Autre",
};

export const NATURES_PRESTATION = ["SERVICE", "FOURNITURE", "LOCATION", "FORFAIT"] as const;
export const LIBELLE_NATURE_PRESTATION: Record<string, string> = {
  SERVICE: "Service",
  FOURNITURE: "Fourniture",
  LOCATION: "Location",
  FORFAIT: "Forfait",
};

export const schemaPrestation = z.object({
  code: optionnel(z.string().trim().max(40)),
  libelle: z.string().trim().min(2, "Libelle requis.").max(200),
  description: optionnel(texteLong),
  famille: z.enum(FAMILLES).default("AUTRE"),
  nature: z.enum(NATURES_PRESTATION).default("SERVICE"),
  unite: z.string().trim().min(1).max(12).default("U"),
  prixUnitaire: montantXof.default(0),
  coutStandard: montantXof.default(0),
  tauxTva: optionnel(z.coerce.number().min(0).max(100)),
});

export const CATEGORIES_EQUIPEMENT = [
  "VEHICULE",
  "GROUPE_ELECTROGENE",
  "OUTILLAGE",
  "MESURE",
  "INFORMATIQUE",
  "AUTRE",
] as const;
export const LIBELLE_CATEGORIE_EQUIPEMENT: Record<string, string> = {
  VEHICULE: "Véhicule",
  GROUPE_ELECTROGENE: "Groupe électrogène",
  OUTILLAGE: "Outillage",
  MESURE: "Appareil de mesure",
  INFORMATIQUE: "Informatique",
  AUTRE: "Autre",
};

export const ETATS_EQUIPEMENT = ["DISPONIBLE", "AFFECTE", "MAINTENANCE", "HORS_SERVICE", "CEDE"] as const;
export const LIBELLE_ETAT_EQUIPEMENT: Record<string, string> = {
  DISPONIBLE: "Disponible",
  AFFECTE: "Affecté",
  MAINTENANCE: "En maintenance",
  HORS_SERVICE: "Hors service",
  CEDE: "Cédé",
};

export const schemaEquipement = z.object({
  code: optionnel(z.string().trim().max(40)),
  libelle: z.string().trim().min(2, "Libelle requis.").max(200),
  categorie: z.enum(CATEGORIES_EQUIPEMENT).default("AUTRE"),
  marque: optionnel(texteCourt),
  modele: optionnel(texteCourt),
  numeroSerie: optionnel(texteCourt),
  immatriculation: optionnel(texteCourt),
  dateAcquisition: optionnel(z.coerce.date()),
  valeurAcquisition: optionnel(montantXof),
  etat: z.enum(ETATS_EQUIPEMENT).default("DISPONIBLE"),
  siteId: optionnel(z.string()),
  prochaineMaintenance: optionnel(z.coerce.date()),
  notes: optionnel(texteLong),
});

// --- Maintenance et calibrage des équipements (QHSE) ---

export const TYPES_MAINTENANCE = ["PREVENTIVE", "CORRECTIVE", "CALIBRAGE", "CONTROLE_REGLEMENTAIRE"] as const;
export const LIBELLE_TYPE_MAINTENANCE: Record<string, string> = {
  PREVENTIVE: "Maintenance préventive",
  CORRECTIVE: "Maintenance corrective",
  CALIBRAGE: "Calibrage / étalonnage",
  CONTROLE_REGLEMENTAIRE: "Contrôle réglementaire",
};

export const RESULTATS_MAINTENANCE = ["CONFORME", "NON_CONFORME", "A_SURVEILLER"] as const;
export const LIBELLE_RESULTAT_MAINTENANCE: Record<string, string> = {
  CONFORME: "Conforme",
  NON_CONFORME: "Non conforme",
  A_SURVEILLER: "À surveiller",
};

export const STATUTS_MAINTENANCE = ["PLANIFIEE", "REALISEE", "VALIDEE", "ANNULEE"] as const;
export const LIBELLE_STATUT_MAINTENANCE: Record<string, string> = {
  PLANIFIEE: "Planifiée",
  REALISEE: "Réalisée",
  VALIDEE: "Validée",
  ANNULEE: "Annulée",
};

export const schemaDeclarationMaintenance = z.object({
  type: z.enum(TYPES_MAINTENANCE).default("PREVENTIVE"),
  datePrevue: optionnel(z.coerce.date()),
  intervenant: optionnel(texteCourt),
});

export const schemaCompteRenduMaintenance = z.object({
  dateRealisation: z.coerce.date(),
  compteRendu: z.string().trim().min(5, "Décrivez l'intervention réalisée.").max(2000),
  resultat: z.enum(RESULTATS_MAINTENANCE),
  prochaineEcheance: optionnel(z.coerce.date()),
  cout: optionnel(montantXof),
});

export const TYPES_CONTRAT = ["CDI", "CDD", "PRESTATAIRE", "STAGE", "INTERIM"] as const;
export const LIBELLE_TYPE_CONTRAT: Record<string, string> = {
  CDI: "CDI",
  CDD: "CDD",
  PRESTATAIRE: "Prestataire",
  STAGE: "Stage",
  INTERIM: "Intérim",
};

export const SITUATIONS_FAMILIALES = ["CELIBATAIRE", "MARIE", "DIVORCE", "VEUF"] as const;
export const LIBELLE_SITUATION_FAMILIALE: Record<string, string> = {
  CELIBATAIRE: "Célibataire",
  MARIE: "Marié(e)",
  DIVORCE: "Divorcé(e)",
  VEUF: "Veuf(ve)",
};

export const schemaCollaborateur = z.object({
  matricule: optionnel(z.string().trim().max(40)),
  nom: z.string().trim().min(2, "Nom requis.").max(100),
  prenom: z.string().trim().min(2, "Prenom requis.").max(100),
  utilisateurId: optionnel(z.string()),
  fonction: optionnel(texteCourt),
  departement: optionnel(texteCourt),
  typeContrat: z.enum(TYPES_CONTRAT).default("CDI"),
  dateEntree: optionnel(z.coerce.date()),
  dateSortie: optionnel(z.coerce.date()),
  // Coordonnees desormais obligatoires : un employe doit etre joignable.
  telephone: telephoneSenegal,
  email: z.string().trim().toLowerCase().email("Adresse e-mail obligatoire et valide."),
  adresse: z.string().trim().min(5, "Adresse obligatoire.").max(200),
  // Remuneration : au Senegal on raisonne salaire mensuel brut, pas cout horaire.
  salaire: montantXof.default(0),
  // Dossier administratif de l'employe
  dateNaissance: optionnel(z.coerce.date()),
  lieuNaissance: optionnel(texteCourt),
  nationalite: optionnel(texteCourt),
  numeroCni: optionnel(z.string().trim().max(40)),
  situationFamiliale: optionnel(z.enum(SITUATIONS_FAMILIALES)),
  nombreEnfants: z.coerce.number().int().min(0).max(30).default(0),
  numeroSecuriteSociale: optionnel(z.string().trim().max(40)),
  banque: optionnel(texteCourt),
  numeroCompte: optionnel(z.string().trim().max(40)),
  contactUrgenceNom: optionnel(texteCourt),
  contactUrgenceTelephone: optionnel(telephoneSenegal),
});

// ---------------------------------------------------------------------------
// Projets
// ---------------------------------------------------------------------------

export const STATUTS_PROJET = [
  "BROUILLON",
  "EN_PREPARATION",
  "EN_COURS",
  "SUSPENDU",
  "LIVRE",
  "CLOTURE",
  "ANNULE",
] as const;
export const LIBELLE_STATUT_PROJET: Record<string, string> = {
  BROUILLON: "Brouillon",
  EN_PREPARATION: "En préparation",
  EN_COURS: "En cours",
  SUSPENDU: "Suspendu",
  LIVRE: "Livré",
  CLOTURE: "Clôturé",
  ANNULE: "Annulé",
};

export const schemaProjet = z.object({
  nom: z.string().trim().min(2, "Nom du projet requis.").max(200),
  description: optionnel(texteLong),
  clientId: optionnel(z.string()),
  famille: z.enum(FAMILLES).default("AUTRE"),
  statut: z.enum(STATUTS_PROJET).default("BROUILLON"),
  dateDebut: optionnel(z.coerce.date()),
  dateFinPrevue: optionnel(z.coerce.date()),
  dateFinReelle: optionnel(z.coerce.date()),
  budgetVente: montantXof.default(0),
  budgetCout: montantXof.default(0),
  avancement: pourcentage.default(0),
  responsableId: optionnel(z.string()),
  notes: optionnel(texteLong),
  sites: z.array(z.string()).default([]),
});

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export const CATEGORIES_DOCUMENT = [
  "CONTRAT",
  "DEVIS",
  "FACTURE",
  "PV",
  "PHOTO",
  "ATTESTATION",
  "PROCEDURE",
  "AUTRE",
] as const;
export const LIBELLE_CATEGORIE_DOCUMENT: Record<string, string> = {
  CONTRAT: "Contrat",
  DEVIS: "Devis / proforma",
  FACTURE: "Facture",
  PV: "PV / rapport",
  PHOTO: "Photo de chantier",
  ATTESTATION: "Attestation",
  PROCEDURE: "Procédure / qualité",
  AUTRE: "Autre",
};

export const NIVEAUX_CONFIDENTIALITE = ["C0", "C1", "C2", "C3"] as const;
export const LIBELLE_CONFIDENTIALITE: Record<string, string> = {
  C0: "C0 — Public",
  C1: "C1 — Interne",
  C2: "C2 — Confidentiel",
  C3: "C3 — Secret",
};

export const schemaDocument = z.object({
  nom: z.string().trim().min(2, "Nom du document requis.").max(200),
  categorie: z.enum(CATEGORIES_DOCUMENT).default("AUTRE"),
  confidentialite: z.enum(NIVEAUX_CONFIDENTIALITE).default("C1"),
  description: optionnel(texteLong),
  tiersId: optionnel(z.string()),
  siteId: optionnel(z.string()),
  projetId: optionnel(z.string()),
  collaborateurId: optionnel(z.string()),
});

/** Convertit une erreur Zod en dictionnaire champ -> message, pour les formulaires. */
export function erreursDeChamps(erreur: z.ZodError): Record<string, string> {
  const resultat: Record<string, string> = {};
  for (const probleme of erreur.issues) {
    const cle = probleme.path.join(".") || "_global";
    if (!resultat[cle]) resultat[cle] = probleme.message;
  }
  return resultat;
}
