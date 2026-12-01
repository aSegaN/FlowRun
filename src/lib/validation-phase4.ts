import { z } from "zod";
import { optionnel, texteCourt, texteLong, montantXof } from "@/lib/validation";
import { TYPES_ABSENCE } from "@/lib/rh";
import { TYPES_HABILITATION } from "@/lib/rh";
import { NATURES_INCIDENT, GRAVITES_INCIDENT, CATEGORIES_RISQUE } from "@/lib/qhse";
import { CATEGORIES_ARTICLE, TYPES_MAGASIN, TYPES_MOUVEMENT_STOCK } from "@/lib/stocks";

// --- RH ---------------------------------------------------------------------

export const schemaAbsence = z
  .object({
    collaborateurId: z.string().min(1, "Collaborateur requis."),
    type: z.enum(TYPES_ABSENCE).default("CONGE"),
    dateDebut: z.coerce.date(),
    dateFin: z.coerce.date(),
    motif: optionnel(texteLong),
  })
  .refine((d) => d.dateFin >= d.dateDebut, { message: "La date de fin doit suivre la date de début.", path: ["dateFin"] });

export const schemaFeuilleTemps = z.object({
  collaborateurId: z.string().min(1, "Collaborateur requis."),
  projetId: optionnel(z.string()),
  date: z.coerce.date(),
  duree: z.coerce.number().min(0.25, "Durée minimale 0,25 jour.").max(2, "Au plus 2 jours par ligne."),
  activite: optionnel(texteCourt),
  description: optionnel(texteCourt),
});

export const schemaHabilitation = z.object({
  collaborateurId: z.string().min(1),
  type: z.enum(TYPES_HABILITATION).default("HABILITATION"),
  libelle: z.string().trim().min(2, "Libellé requis.").max(200),
  organisme: optionnel(texteCourt),
  dateObtention: optionnel(z.coerce.date()),
  dateExpiration: optionnel(z.coerce.date()),
  notes: optionnel(texteLong),
});

// --- QHSE -------------------------------------------------------------------

export const schemaIncident = z.object({
  date: z.coerce.date().default(() => new Date()),
  nature: z.enum(NATURES_INCIDENT).default("PRESQU_ACCIDENT"),
  gravite: z.enum(GRAVITES_INCIDENT).default("MINEURE"),
  titre: z.string().trim().min(3, "Titre requis.").max(200),
  description: z.string().trim().min(3, "Décrivez ce qui s'est passé.").max(5000),
  mesuresImmediates: optionnel(texteLong),
  siteId: optionnel(z.string()),
  projetId: optionnel(z.string()),
  collaborateurId: optionnel(z.string()),
  avecArret: z.coerce.boolean().default(false),
});

export const schemaRisque = z.object({
  libelle: z.string().trim().min(3, "Libellé requis.").max(200),
  description: optionnel(texteLong),
  categorie: z.enum(CATEGORIES_RISQUE).default("SECURITE"),
  probabilite: z.coerce.number().int().min(1).max(5).default(1),
  gravite: z.coerce.number().int().min(1).max(5).default(1),
  mesures: optionnel(texteLong),
  siteId: optionnel(z.string()),
  projetId: optionnel(z.string()),
});

export const schemaAction = z.object({
  libelle: z.string().trim().min(3, "Libellé requis.").max(200),
  description: optionnel(texteLong),
  incidentId: optionnel(z.string()),
  risqueId: optionnel(z.string()),
  responsableId: optionnel(z.string()),
  dateEcheance: optionnel(z.coerce.date()),
});

// --- Stocks -----------------------------------------------------------------

export const schemaArticle = z.object({
  code: optionnel(z.string().trim().max(40)),
  libelle: z.string().trim().min(2, "Libellé requis.").max(200),
  categorie: z.enum(CATEGORIES_ARTICLE).default("AUTRE"),
  unite: z.string().trim().min(1).max(12).default("U"),
  stockMini: z.coerce.number().min(0).default(0),
  prixMoyen: montantXof.default(0),
});

export const schemaMagasin = z.object({
  code: optionnel(z.string().trim().max(20)),
  libelle: z.string().trim().min(2, "Libellé requis.").max(100),
  type: z.enum(TYPES_MAGASIN).default("DEPOT"),
  adresse: optionnel(texteCourt),
});

export const schemaMouvementStock = z
  .object({
    type: z.enum(TYPES_MOUVEMENT_STOCK).default("ENTREE"),
    articleId: z.string().min(1, "Article requis."),
    magasinId: z.string().min(1, "Magasin requis."),
    magasinDestId: optionnel(z.string()),
    date: z.coerce.date().default(() => new Date()),
    quantite: z.coerce.number().refine((q) => q !== 0, "Quantité non nulle requise."),
    prixUnitaire: optionnel(montantXof),
    projetId: optionnel(z.string()),
    reference: optionnel(texteCourt),
    motif: optionnel(texteCourt),
  })
  .refine((d) => d.type !== "TRANSFERT" || (d.magasinDestId && d.magasinDestId !== d.magasinId), {
    message: "Un transfert exige un magasin de destination différent.",
    path: ["magasinDestId"],
  });
