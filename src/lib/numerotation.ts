import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Numerotation des pieces — FLOW NRG.
 *
 * Format : PREFIXE-ANNEE-NNNN (ex. FAC-2026-0001), sequence continue par type
 * et par annee, conformement a la charte de nommage et a l'obligation fiscale
 * de sequence sans trou.
 *
 * Regles :
 *  - l'attribution se fait DANS la transaction qui cree la piece ; si la
 *    creation echoue, le compteur n'avance pas ;
 *  - un numero attribue n'est jamais reutilise, meme apres annulation : une
 *    piece annulee garde son numero avec le statut ANNULE ;
 *  - les referentiels (clients, sites...) utilisent le meme mecanisme sans
 *    l'annee, via `attribuerCodeReferentiel`.
 */

export type TypePiece = {
  code: string;
  prefixe: string;
  libelle: string;
  /** false = code sans annee (referentiels) */
  annualise: boolean;
  longueur: number;
};

export const TYPES_PIECES: Record<string, TypePiece> = {
  // Referentiels
  CLIENT: { code: "CLIENT", prefixe: "CLI", libelle: "Client", annualise: false, longueur: 4 },
  FOURNISSEUR: { code: "FOURNISSEUR", prefixe: "FRN", libelle: "Fournisseur", annualise: false, longueur: 4 },
  PARTENAIRE: { code: "PARTENAIRE", prefixe: "PRT", libelle: "Partenaire", annualise: false, longueur: 4 },
  SITE: { code: "SITE", prefixe: "SIT", libelle: "Site", annualise: false, longueur: 4 },
  PRESTATION: { code: "PRESTATION", prefixe: "PRS", libelle: "Prestation", annualise: false, longueur: 4 },
  EQUIPEMENT: { code: "EQUIPEMENT", prefixe: "EQP", libelle: "Equipement", annualise: false, longueur: 4 },
  COLLABORATEUR: { code: "COLLABORATEUR", prefixe: "COL", libelle: "Collaborateur", annualise: false, longueur: 4 },

  // Pieces commerciales et financieres
  DEVIS: { code: "DEVIS", prefixe: "DEV", libelle: "Devis", annualise: true, longueur: 4 },
  PROFORMA: { code: "PROFORMA", prefixe: "PF", libelle: "Facture proforma", annualise: true, longueur: 4 },
  COMMANDE_CLIENT: { code: "COMMANDE_CLIENT", prefixe: "BCC", libelle: "Commande client", annualise: true, longueur: 4 },
  FACTURE: { code: "FACTURE", prefixe: "FAC", libelle: "Facture client", annualise: true, longueur: 4 },
  FACTURE_ACOMPTE: { code: "FACTURE_ACOMPTE", prefixe: "FAC-AC", libelle: "Facture d'acompte", annualise: true, longueur: 4 },
  AVOIR: { code: "AVOIR", prefixe: "AV", libelle: "Avoir", annualise: true, longueur: 4 },
  DEMANDE_ACHAT: { code: "DEMANDE_ACHAT", prefixe: "DA", libelle: "Demande d'achat", annualise: true, longueur: 4 },
  COMMANDE_FOURNISSEUR: { code: "COMMANDE_FOURNISSEUR", prefixe: "BCF", libelle: "Commande fournisseur", annualise: true, longueur: 4 },
  FACTURE_FOURNISSEUR: { code: "FACTURE_FOURNISSEUR", prefixe: "FF", libelle: "Facture fournisseur", annualise: true, longueur: 4 },
  NOTE_FRAIS: { code: "NOTE_FRAIS", prefixe: "NDF", libelle: "Note de frais", annualise: true, longueur: 4 },
  DEPENSE: { code: "DEPENSE", prefixe: "DEP", libelle: "Depense", annualise: true, longueur: 4 },
  MOUVEMENT: { code: "MOUVEMENT", prefixe: "MVT", libelle: "Mouvement de tresorerie", annualise: true, longueur: 5 },
  COMPTE: { code: "COMPTE", prefixe: "CPT", libelle: "Compte de tresorerie", annualise: false, longueur: 3 },

  // Projets et operations
  PROJET: { code: "PROJET", prefixe: "PRJ", libelle: "Projet", annualise: true, longueur: 4 },
  ORDRE_TRAVAIL: { code: "ORDRE_TRAVAIL", prefixe: "OT", libelle: "Ordre de travail", annualise: true, longueur: 4 },
  BON_LIVRAISON: { code: "BON_LIVRAISON", prefixe: "BL", libelle: "Bon de livraison", annualise: true, longueur: 4 },
  PV_RECEPTION: { code: "PV_RECEPTION", prefixe: "PV", libelle: "PV de reception", annualise: true, longueur: 4 },

  // QHSE
  INCIDENT: { code: "INCIDENT", prefixe: "INC", libelle: "Incident", annualise: true, longueur: 4 },
  NON_CONFORMITE: { code: "NON_CONFORMITE", prefixe: "NC", libelle: "Non-conformite", annualise: true, longueur: 4 },
  ACTION: { code: "ACTION", prefixe: "ACT", libelle: "Action corrective", annualise: true, longueur: 4 },
  RISQUE: { code: "RISQUE", prefixe: "RSQ", libelle: "Risque", annualise: false, longueur: 4 },
  MAINTENANCE: { code: "MAINTENANCE", prefixe: "MNT", libelle: "Maintenance equipement", annualise: true, longueur: 4 },

  // Stocks
  ARTICLE: { code: "ARTICLE", prefixe: "ART", libelle: "Article", annualise: false, longueur: 4 },
  MAGASIN: { code: "MAGASIN", prefixe: "MAG", libelle: "Magasin", annualise: false, longueur: 3 },
  MOUVEMENT_STOCK: { code: "MOUVEMENT_STOCK", prefixe: "MVS", libelle: "Mouvement de stock", annualise: true, longueur: 5 },
};

const ANNEE_REFERENTIEL = 0;

function formater(prefixe: string, annee: number, numero: number, longueur: number): string {
  const corps = String(numero).padStart(longueur, "0");
  return annee === ANNEE_REFERENTIEL ? `${prefixe}-${corps}` : `${prefixe}-${annee}-${corps}`;
}

/**
 * Attribue le prochain numero dans une transaction. L'appelant DOIT fournir le
 * client transactionnel afin que l'increment et la creation de la piece soient
 * atomiques.
 */
export async function attribuerNumero(
  tx: Prisma.TransactionClient,
  typeCode: keyof typeof TYPES_PIECES | string,
  dateReference: Date = new Date(),
): Promise<string> {
  const type = TYPES_PIECES[typeCode];
  if (!type) throw new Error(`Type de piece inconnu : ${typeCode}`);

  const annee = type.annualise ? dateReference.getUTCFullYear() : ANNEE_REFERENTIEL;

  const sequence = await tx.sequence.upsert({
    where: { typeCode_annee: { typeCode: type.code, annee } },
    create: {
      typeCode: type.code,
      annee,
      prefixe: type.prefixe,
      dernier: 1,
      longueur: type.longueur,
    },
    update: { dernier: { increment: 1 } },
  });

  return formater(sequence.prefixe, annee, sequence.dernier, sequence.longueur);
}

/** Lecture seule : prochain numero sans consommer la sequence (apercu). */
export async function apercuProchainNumero(
  typeCode: keyof typeof TYPES_PIECES | string,
  dateReference: Date = new Date(),
): Promise<string> {
  const type = TYPES_PIECES[typeCode];
  if (!type) throw new Error(`Type de piece inconnu : ${typeCode}`);
  const annee = type.annualise ? dateReference.getUTCFullYear() : ANNEE_REFERENTIEL;
  const sequence = await prisma.sequence.findUnique({
    where: { typeCode_annee: { typeCode: type.code, annee } },
  });
  return formater(type.prefixe, annee, (sequence?.dernier ?? 0) + 1, sequence?.longueur ?? type.longueur);
}

/** Raccourci hors transaction, pour les creations simples. */
export async function attribuerNumeroSimple(
  typeCode: keyof typeof TYPES_PIECES | string,
  dateReference: Date = new Date(),
): Promise<string> {
  return prisma.$transaction((tx) => attribuerNumero(tx, typeCode, dateReference));
}
