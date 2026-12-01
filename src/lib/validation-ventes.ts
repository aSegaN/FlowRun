import { z } from "zod";
import { montantXof, quantite, optionnel, texteCourt, texteLong } from "@/lib/validation";

/**
 * Schemas de validation des pieces commerciales et financieres (phase 2).
 * Separes de validation.ts pour garder chaque fichier lisible.
 */

// ---------------------------------------------------------------------------
// Pieces de vente (devis, proforma, facture, avoir)
// ---------------------------------------------------------------------------

export const schemaLigneVente = z.object({
  prestationId: optionnel(z.string()),
  designation: z.string().trim().min(2, "Designation requise.").max(300),
  description: optionnel(texteLong),
  quantite: quantite.refine((q) => q > 0, "La quantité doit être superieure a zero."),
  unite: z.string().trim().min(1).max(12).default("U"),
  prixUnitaire: montantXof,
  remisePct: z.coerce.number().min(0, "Remise negative impossible.").max(100, "Remise plafonnee a 100 %.").default(0),
  tauxTva: z.coerce.number().min(0).max(100).default(0),
});

export type LigneVenteSaisie = z.infer<typeof schemaLigneVente>;

export const schemaPieceVente = z.object({
  type: z.enum(["DEVIS", "PROFORMA"]).default("DEVIS"),
  clientId: z.string().min(1, "Choisissez un client."),
  projetId: optionnel(z.string()),
  contactNom: optionnel(texteCourt),
  date: z.coerce.date().default(() => new Date()),
  dateValidite: optionnel(z.coerce.date()),
  objet: optionnel(texteCourt),
  conditions: optionnel(texteLong),
  notes: optionnel(texteLong),
  lignes: z.array(schemaLigneVente).min(1, "Ajoutez au moins une ligne."),
});

export type PieceVenteSaisie = z.infer<typeof schemaPieceVente>;

// ---------------------------------------------------------------------------
// Facturation d'une commande
// ---------------------------------------------------------------------------

export const schemaFacturation = z
  .object({
    // TOTALE | ACOMPTE | PARTIELLE
    mode: z.enum(["TOTALE", "ACOMPTE", "PARTIELLE"]).default("TOTALE"),
    // Pour un acompte : pourcentage du TTC de la commande.
    pourcentageAcompte: z.coerce.number().min(1).max(100).optional(),
    dateEcheance: optionnel(z.coerce.date()),
  })
  .refine((d) => d.mode !== "ACOMPTE" || (d.pourcentageAcompte ?? 0) > 0, {
    message: "Indiquez le pourcentage de l'acompte.",
    path: ["pourcentageAcompte"],
  });

// ---------------------------------------------------------------------------
// Avoir
// ---------------------------------------------------------------------------

export const schemaAvoir = z.object({
  motif: z.string().trim().min(3, "Indiquez le motif de l'avoir.").max(500),
  // TOTAL : reprend tout le TTC de la facture ; PARTIEL : montant saisi.
  mode: z.enum(["TOTAL", "PARTIEL"]).default("TOTAL"),
  montantTTC: optionnel(montantXof),
});

// ---------------------------------------------------------------------------
// Comptes de tresorerie
// ---------------------------------------------------------------------------

export const TYPES_COMPTE = ["BANQUE", "CAISSE", "MOBILE_MONEY"] as const;
export const LIBELLE_TYPE_COMPTE: Record<string, string> = {
  BANQUE: "Banque",
  CAISSE: "Caisse",
  MOBILE_MONEY: "Mobile money",
};

export const schemaCompte = z.object({
  code: optionnel(z.string().trim().max(20)),
  libelle: z.string().trim().min(2, "Libelle requis.").max(100),
  type: z.enum(TYPES_COMPTE).default("BANQUE"),
  banque: optionnel(texteCourt),
  numeroCompte: optionnel(z.string().trim().max(40)),
  soldeInitial: montantXof.default(0),
});

// ---------------------------------------------------------------------------
// Mouvements de tresorerie
// ---------------------------------------------------------------------------

export const NATURES_MOUVEMENT = [
  "ENCAISSEMENT_CLIENT",
  "PAIEMENT_FOURNISSEUR",
  "DEPENSE",
  "NOTE_FRAIS",
  "VIREMENT_INTERNE",
  "APPORT",
  "AUTRE",
] as const;
export const LIBELLE_NATURE_MOUVEMENT: Record<string, string> = {
  ENCAISSEMENT_CLIENT: "Encaissement client",
  PAIEMENT_FOURNISSEUR: "Paiement fournisseur",
  DEPENSE: "Dépense",
  NOTE_FRAIS: "Note de frais",
  VIREMENT_INTERNE: "Virement interne",
  APPORT: "Apport",
  AUTRE: "Autre",
};

export const MODES_PAIEMENT = ["ESPECES", "CHEQUE", "VIREMENT", "MOBILE_MONEY", "CARTE", "COMPENSATION"] as const;
export const LIBELLE_MODE_PAIEMENT: Record<string, string> = {
  ESPECES: "Especes",
  CHEQUE: "Cheque",
  VIREMENT: "Virement",
  MOBILE_MONEY: "Mobile money",
  CARTE: "Carte",
  COMPENSATION: "Compensation",
};

export const schemaMouvement = z.object({
  date: z.coerce.date().default(() => new Date()),
  sens: z.enum(["ENTREE", "SORTIE"]),
  montant: montantXof.refine((m) => m > 0, "Le montant doit être superieur a zero."),
  compteId: z.string().min(1, "Choisissez un compte."),
  nature: z.enum(NATURES_MOUVEMENT).default("AUTRE"),
  modePaiement: z.enum(MODES_PAIEMENT).default("VIREMENT"),
  reference: optionnel(texteCourt),
  pieceVenteId: optionnel(z.string()),
  tiersId: optionnel(z.string()),
  projetId: optionnel(z.string()),
  libelle: z.string().trim().min(2, "Libelle requis.").max(300),
});

/** Encaissement rattache a une facture : saisie simplifiee. */
export const schemaEncaissement = z.object({
  pieceVenteId: z.string().min(1),
  date: z.coerce.date().default(() => new Date()),
  montant: montantXof.refine((m) => m > 0, "Le montant doit être superieur a zero."),
  compteId: z.string().min(1, "Choisissez un compte."),
  modePaiement: z.enum(MODES_PAIEMENT).default("VIREMENT"),
  reference: optionnel(texteCourt),
});

// ---------------------------------------------------------------------------
// Depenses et notes de frais
// ---------------------------------------------------------------------------

export const CATEGORIES_DEPENSE = [
  "CARBURANT",
  "FOURNITURE",
  "SOUS_TRAITANCE",
  "DEPLACEMENT",
  "LOYER",
  "SERVICE",
  "ENTRETIEN",
  "AUTRE",
] as const;
export const LIBELLE_CATEGORIE_DEPENSE: Record<string, string> = {
  CARBURANT: "Carburant",
  FOURNITURE: "Fourniture",
  SOUS_TRAITANCE: "Sous-traitance",
  DEPLACEMENT: "Deplacement",
  LOYER: "Loyer",
  SERVICE: "Service",
  ENTRETIEN: "Entretien",
  AUTRE: "Autre",
};

export const schemaDepense = z.object({
  type: z.enum(["DEPENSE", "NOTE_FRAIS"]).default("DEPENSE"),
  date: z.coerce.date().default(() => new Date()),
  objet: z.string().trim().min(2, "Objet requis.").max(300),
  categorie: z.enum(CATEGORIES_DEPENSE).default("AUTRE"),
  tiersId: optionnel(z.string()),
  projetId: optionnel(z.string()),
  collaborateurId: optionnel(z.string()),
  assujettiTva: z.coerce.boolean().default(false),
  tauxTva: z.coerce.number().min(0).max(100).default(0),
  montantHT: montantXof.refine((m) => m > 0, "Le montant doit être superieur a zero."),
});

// ---------------------------------------------------------------------------
// Achats — pieces fournisseurs (phase 2)
// ---------------------------------------------------------------------------

export const schemaLigneAchat = z.object({
  prestationId: optionnel(z.string()),
  designation: z.string().trim().min(2, "Designation requise.").max(300),
  description: optionnel(texteLong),
  quantite: quantite.refine((q) => q > 0, "La quantité doit être superieure a zero."),
  unite: z.string().trim().min(1).max(12).default("U"),
  prixUnitaire: montantXof,
  tauxTva: z.coerce.number().min(0).max(100).default(0),
});

export type LigneAchatSaisie = z.infer<typeof schemaLigneAchat>;

export const schemaDemandeAchat = z.object({
  fournisseurId: optionnel(z.string()),
  projetId: optionnel(z.string()),
  date: z.coerce.date().default(() => new Date()),
  objet: z.string().trim().min(2, "Objet requis.").max(300),
  reference: optionnel(texteCourt),
  notes: optionnel(texteLong),
  lignes: z.array(schemaLigneAchat).min(1, "Ajoutez au moins une ligne."),
});

export type DemandeAchatSaisie = z.infer<typeof schemaDemandeAchat>;

export const schemaCommandeFournisseur = z.object({
  fournisseurId: z.string().min(1, "Choisissez un fournisseur."),
  reference: optionnel(texteCourt),
});

export const schemaFactureFournisseur = z.object({
  reference: z.string().trim().min(1, "Saisissez la référence de la facture du fournisseur.").max(100),
  dateEcheance: optionnel(z.coerce.date()),
});

export const schemaPaiementFournisseur = z.object({
  pieceAchatId: z.string().min(1),
  date: z.coerce.date().default(() => new Date()),
  montant: montantXof.refine((m) => m > 0, "Le montant doit être superieur a zero."),
  compteId: z.string().min(1, "Choisissez un compte."),
  modePaiement: z.enum(MODES_PAIEMENT).default("VIREMENT"),
  reference: optionnel(texteCourt),
});
