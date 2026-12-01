import { z } from "zod";
import { optionnel, texteCourt, texteLong, pourcentage } from "@/lib/validation";
import { TYPES_ACTIVITE_INTERVENTION } from "@/lib/operations";

/** Schemas de validation du module Projets et opérations (phase 3). */

export const schemaActivite = z.object({
  projetId: z.string().min(1),
  siteId: optionnel(z.string()),
  libelle: z.string().trim().min(2, "Libellé requis.").max(200),
  description: optionnel(texteLong),
  type: z.enum(["TACHE", "JALON"]).default("TACHE"),
  statut: z.enum(["A_FAIRE", "EN_COURS", "FAIT", "BLOQUE"]).default("A_FAIRE"),
  responsableId: optionnel(z.string()),
  dateDebutPrevue: optionnel(z.coerce.date()),
  dateFinPrevue: optionnel(z.coerce.date()),
  avancement: pourcentage.default(0),
});

export const schemaOrdreTravail = z.object({
  projetId: z.string().min(1),
  siteId: optionnel(z.string()),
  objet: z.string().trim().min(2, "Objet requis.").max(200),
  description: optionnel(texteLong),
  responsableId: optionnel(z.string()),
  datePlanifiee: optionnel(z.coerce.date()),
});

export const schemaRapportIntervention = z.object({
  compteRendu: z.string().trim().min(3, "Décrivez l'intervention réalisée.").max(5000),
  heuresPassees: optionnel(z.coerce.number().min(0).max(10000)),
  dateRealisation: optionnel(z.coerce.date()),
});

export const schemaActiviteIntervention = z.object({
  type: z.enum(TYPES_ACTIVITE_INTERVENTION).default("AUTRE"),
  libelle: z.string().trim().min(2, "Décrivez l'activité réalisée.").max(200),
  description: optionnel(texteLong),
  intervenantId: optionnel(z.string()),
  date: z.coerce.date().default(() => new Date()),
  duree: optionnel(z.coerce.number().min(0, "Durée invalide.").max(10000)),
});

export const schemaPvReception = z.object({
  projetId: z.string().min(1),
  date: z.coerce.date().default(() => new Date()),
  objet: optionnel(texteCourt),
  signataireClient: optionnel(texteCourt),
  signataireEntreprise: optionnel(texteCourt),
  observations: optionnel(texteLong),
  // Sites couverts par le PV, avec leur avis.
  sites: z
    .array(
      z.object({
        siteId: z.string().min(1),
        avis: z.enum(["ACCEPTE", "ACCEPTE_RESERVE", "REFUSE"]).default("ACCEPTE"),
      }),
    )
    .min(1, "Sélectionnez au moins un site."),
});

export const schemaReserve = z.object({
  pvId: z.string().min(1),
  siteId: optionnel(z.string()),
  libelle: z.string().trim().min(3, "Décrivez la réserve.").max(500),
  gravite: z.enum(["MINEURE", "MAJEURE"]).default("MINEURE"),
});
