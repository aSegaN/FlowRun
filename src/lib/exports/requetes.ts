/**
 * Constructeurs de requête des listes (where + tri), partagés entre la page
 * d'écran et l'export. Un seul endroit décide quels enregistrements une liste
 * montre : impossible que le fichier exporté et le tableau affiché divergent.
 *
 * Chaque fonction lit les mêmes paramètres d'URL que la page (recherche « q »,
 * filtres, tri) et renvoie le `where`, le `orderBy`, et le tri résolu (pour les
 * en-têtes triables côté écran).
 */

import type { Prisma } from "@prisma/client";
import { lireParametre, lireTri, type ParametresListe } from "@/lib/liste";

export type Requete<TWhere, TChamp extends string> = {
  where: TWhere;
  orderBy: Record<string, "asc" | "desc">;
  champ: TChamp;
  sens: "asc" | "desc";
};

/** Pour les listes à tri fixe (trésorerie, audit) : pas de colonne triable. */
export type RequeteFixe<TWhere> = {
  where: TWhere;
  orderBy: Record<string, "asc" | "desc"> | Record<string, "asc" | "desc">[];
};

export const TRI_TIERS = ["raisonSociale", "code", "ville", "creeLe"] as const;

export function requeteTiers(
  p: ParametresListe,
): Requete<Prisma.TiersWhereInput, (typeof TRI_TIERS)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const nature = lireParametre(p, "nature");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_TIERS, "raisonSociale");

  const where: Prisma.TiersWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(nature ? { natures: { contains: nature } } : {}),
    ...(q
      ? {
          OR: [
            { raisonSociale: { contains: q } },
            { code: { contains: q } },
            { sigle: { contains: q } },
            { ninea: { contains: q } },
            { ville: { contains: q } },
            { email: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const TRI_SITES = ["nom", "code", "ville", "creeLe"] as const;

export function requeteSites(
  p: ParametresListe,
): Requete<Prisma.SiteWhereInput, (typeof TRI_SITES)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const type = lireParametre(p, "type");
  const clientId = lireParametre(p, "client");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_SITES, "nom");

  const where: Prisma.SiteWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(type ? { type } : {}),
    ...(clientId ? { clientId } : {}),
    ...(q
      ? {
          OR: [
            { nom: { contains: q } },
            { code: { contains: q } },
            { ville: { contains: q } },
            { adresse: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const TRI_PRESTATIONS = ["libelle", "code", "prixUnitaire", "famille"] as const;

export function requetePrestations(
  p: ParametresListe,
): Requete<Prisma.PrestationWhereInput, (typeof TRI_PRESTATIONS)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const famille = lireParametre(p, "famille");
  const nature = lireParametre(p, "nature");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_PRESTATIONS, "libelle");

  const where: Prisma.PrestationWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(famille ? { famille } : {}),
    ...(nature ? { nature } : {}),
    ...(q
      ? {
          OR: [
            { libelle: { contains: q } },
            { code: { contains: q } },
            { description: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const TRI_EQUIPEMENTS = ["libelle", "code", "etat", "prochaineMaintenance"] as const;

export function requeteEquipements(
  p: ParametresListe,
): Requete<Prisma.EquipementWhereInput, (typeof TRI_EQUIPEMENTS)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const categorie = lireParametre(p, "categorie");
  const etat = lireParametre(p, "etat");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_EQUIPEMENTS, "libelle");

  const where: Prisma.EquipementWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(categorie ? { categorie } : {}),
    ...(etat ? { etat } : {}),
    ...(q
      ? {
          OR: [
            { libelle: { contains: q } },
            { code: { contains: q } },
            { marque: { contains: q } },
            { modele: { contains: q } },
            { numeroSerie: { contains: q } },
            { immatriculation: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const TRI_COLLABORATEURS = ["nom", "matricule", "dateEntree", "departement"] as const;

export function requeteCollaborateurs(
  p: ParametresListe,
): Requete<Prisma.CollaborateurWhereInput, (typeof TRI_COLLABORATEURS)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const typeContrat = lireParametre(p, "contrat");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_COLLABORATEURS, "nom");

  const where: Prisma.CollaborateurWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(typeContrat ? { typeContrat } : {}),
    ...(q
      ? {
          OR: [
            { nom: { contains: q } },
            { prenom: { contains: q } },
            { matricule: { contains: q } },
            { fonction: { contains: q } },
            { departement: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

// ---------------------------------------------------------------------------
// Pièces de vente (devis/proforma, commandes, factures) et pièces d'achat.
// ---------------------------------------------------------------------------

const TRI_PIECE_VENTE = ["numero", "date", "dateEcheance", "totalTTC", "statut"] as const;

function requetePieceVente(
  p: ParametresListe,
  type: Prisma.PieceVenteWhereInput["type"],
): Requete<Prisma.PieceVenteWhereInput, (typeof TRI_PIECE_VENTE)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const statut = lireParametre(p, "statut");
  const clientId = lireParametre(p, "client");
  const { champ, sens } = lireTri(p, TRI_PIECE_VENTE, "date", "desc");

  const where: Prisma.PieceVenteWhereInput = {
    type,
    ...(statut ? { statut } : {}),
    ...(clientId ? { clientId } : {}),
    ...(q
      ? {
          OR: [
            { numero: { contains: q } },
            { objet: { contains: q } },
            { client: { raisonSociale: { contains: q } } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const requeteDevis = (p: ParametresListe) =>
  requetePieceVente(p, { in: ["DEVIS", "PROFORMA"] });
export const requeteCommandesVente = (p: ParametresListe) => requetePieceVente(p, "COMMANDE");
export const requeteFacturesVente = (p: ParametresListe) =>
  requetePieceVente(p, { in: ["FACTURE", "FACTURE_ACOMPTE"] });

const TRI_PIECE_ACHAT = ["numero", "date", "dateEcheance", "totalTTC", "statut"] as const;

function requetePieceAchat(
  p: ParametresListe,
  type: string,
  rechercheReference: boolean,
): Requete<Prisma.PieceAchatWhereInput, (typeof TRI_PIECE_ACHAT)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const statut = lireParametre(p, "statut");
  const { champ, sens } = lireTri(p, TRI_PIECE_ACHAT, "date", "desc");

  const where: Prisma.PieceAchatWhereInput = {
    type,
    ...(statut ? { statut } : {}),
    ...(q
      ? {
          OR: [
            { numero: { contains: q } },
            rechercheReference ? { reference: { contains: q } } : { objet: { contains: q } },
            { fournisseur: { raisonSociale: { contains: q } } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const requeteDemandesAchat = (p: ParametresListe) =>
  requetePieceAchat(p, "DEMANDE_ACHAT", false);
export const requeteCommandesAchat = (p: ParametresListe) =>
  requetePieceAchat(p, "COMMANDE_FOURNISSEUR", false);
export const requeteFacturesAchat = (p: ParametresListe) =>
  requetePieceAchat(p, "FACTURE_FOURNISSEUR", true);

// ---------------------------------------------------------------------------
// Dépenses, trésorerie, projets, documents, journal d'audit.
// ---------------------------------------------------------------------------

export const TRI_DEPENSES = ["numero", "date", "montantTTC", "statut"] as const;

export function requeteDepenses(
  p: ParametresListe,
): Requete<Prisma.DepenseWhereInput, (typeof TRI_DEPENSES)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const statut = lireParametre(p, "statut");
  const categorie = lireParametre(p, "categorie");
  const { champ, sens } = lireTri(p, TRI_DEPENSES, "date", "desc");

  const where: Prisma.DepenseWhereInput = {
    archiveLe: null,
    ...(statut ? { statut } : {}),
    ...(categorie ? { categorie } : {}),
    ...(q ? { OR: [{ objet: { contains: q } }, { numero: { contains: q } }] } : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export function requeteTresorerie(p: ParametresListe): RequeteFixe<Prisma.MouvementWhereInput> {
  const q = lireParametre(p, "q")?.trim();
  const compteId = lireParametre(p, "compte");
  const nature = lireParametre(p, "nature");
  const sens = lireParametre(p, "sens");

  const where: Prisma.MouvementWhereInput = {
    ...(compteId ? { compteId } : {}),
    ...(nature ? { nature } : {}),
    ...(sens ? { sens } : {}),
    ...(q
      ? {
          OR: [
            { libelle: { contains: q } },
            { numero: { contains: q } },
            { reference: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: [{ date: "desc" }, { creeLe: "desc" }] };
}

export const TRI_PROJETS = ["nom", "code", "dateFinPrevue", "budgetVente", "avancement"] as const;

export function requeteProjets(
  p: ParametresListe,
): Requete<Prisma.ProjetWhereInput, (typeof TRI_PROJETS)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const statut = lireParametre(p, "statut");
  const famille = lireParametre(p, "famille");
  const clientId = lireParametre(p, "client");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_PROJETS, "code", "desc");

  const where: Prisma.ProjetWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(statut ? { statut } : {}),
    ...(famille ? { famille } : {}),
    ...(clientId ? { clientId } : {}),
    ...(q
      ? {
          OR: [
            { nom: { contains: q } },
            { code: { contains: q } },
            { description: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export const TRI_DOCUMENTS = ["nom", "creeLe", "categorie", "tailleOctets"] as const;

export function requeteDocuments(
  p: ParametresListe,
): Requete<Prisma.DocumentWhereInput, (typeof TRI_DOCUMENTS)[number]> {
  const q = lireParametre(p, "q")?.trim();
  const categorie = lireParametre(p, "categorie");
  const confidentialite = lireParametre(p, "confidentialite");
  const archives = lireParametre(p, "archives") === "1";
  const { champ, sens } = lireTri(p, TRI_DOCUMENTS, "creeLe", "desc");

  const where: Prisma.DocumentWhereInput = {
    archiveLe: archives ? { not: null } : null,
    ...(categorie ? { categorie } : {}),
    ...(confidentialite ? { confidentialite } : {}),
    ...(q ? { OR: [{ nom: { contains: q } }, { description: { contains: q } }] } : {}),
  };

  return { where, orderBy: { [champ]: sens }, champ, sens };
}

export function requeteAudit(p: ParametresListe): RequeteFixe<Prisma.JournalAuditWhereInput> {
  const q = lireParametre(p, "q")?.trim();
  const action = lireParametre(p, "action");
  const entite = lireParametre(p, "entite");

  const where: Prisma.JournalAuditWhereInput = {
    ...(action ? { action } : {}),
    ...(entite ? { entite } : {}),
    ...(q
      ? {
          OR: [
            { resume: { contains: q } },
            { acteur: { contains: q } },
            { entiteId: { contains: q } },
          ],
        }
      : {}),
  };

  return { where, orderBy: { horodatage: "desc" } };
}

// ---------------------------------------------------------------------------
// RH, QHSE, stocks, ordres de travail — listes à tri fixe (pas de pagination).
// ---------------------------------------------------------------------------

export function requeteAbsences(p: ParametresListe): RequeteFixe<Prisma.AbsenceWhereInput> {
  const statut = lireParametre(p, "statut");
  const type = lireParametre(p, "type");
  const q = lireParametre(p, "q")?.trim();
  const where: Prisma.AbsenceWhereInput = {
    ...(statut ? { statut } : {}),
    ...(type ? { type } : {}),
    ...(q ? { collaborateur: { OR: [{ nom: { contains: q } }, { prenom: { contains: q } }] } } : {}),
  };
  return { where, orderBy: { creeLe: "desc" } };
}

export function requeteTemps(p: ParametresListe): RequeteFixe<Prisma.FeuilleTempsWhereInput> {
  const collab = lireParametre(p, "collab");
  const projet = lireParametre(p, "projet");
  const where: Prisma.FeuilleTempsWhereInput = {
    ...(collab ? { collaborateurId: collab } : {}),
    ...(projet ? { projetId: projet } : {}),
  };
  return { where, orderBy: { date: "desc" } };
}

export function requeteIncidents(p: ParametresListe): RequeteFixe<Prisma.IncidentWhereInput> {
  const q = lireParametre(p, "q")?.trim();
  const nature = lireParametre(p, "nature");
  const statut = lireParametre(p, "statut");
  const where: Prisma.IncidentWhereInput = {
    ...(nature ? { nature } : {}),
    ...(statut ? { statut } : {}),
    ...(q ? { OR: [{ numero: { contains: q } }, { titre: { contains: q } }] } : {}),
  };
  return { where, orderBy: { date: "desc" } };
}

export function requeteRisques(p: ParametresListe): RequeteFixe<Prisma.RisqueWhereInput> {
  const categorie = lireParametre(p, "categorie");
  const statut = lireParametre(p, "statut");
  const where: Prisma.RisqueWhereInput = {
    ...(categorie ? { categorie } : {}),
    ...(statut ? { statut } : {}),
  };
  return { where, orderBy: [{ criticite: "desc" }, { creeLe: "desc" }] };
}

export function requeteArticles(p: ParametresListe): RequeteFixe<Prisma.ArticleWhereInput> {
  const q = lireParametre(p, "q")?.trim();
  const categorie = lireParametre(p, "categorie");
  const where: Prisma.ArticleWhereInput = {
    archiveLe: null,
    ...(categorie ? { categorie } : {}),
    ...(q ? { OR: [{ libelle: { contains: q } }, { code: { contains: q } }] } : {}),
  };
  return { where, orderBy: { libelle: "asc" } };
}

export function requeteMouvementsStock(
  p: ParametresListe,
): RequeteFixe<Prisma.MouvementStockWhereInput> {
  const type = lireParametre(p, "type");
  const article = lireParametre(p, "article");
  const where: Prisma.MouvementStockWhereInput = {
    ...(type ? { type } : {}),
    ...(article ? { articleId: article } : {}),
  };
  return { where, orderBy: { date: "desc" } };
}

export function requeteMagasins(): RequeteFixe<Prisma.MagasinWhereInput> {
  return { where: { archiveLe: null }, orderBy: { libelle: "asc" } };
}

export function requeteOrdresTravail(
  p: ParametresListe,
): RequeteFixe<Prisma.OrdreTravailWhereInput> {
  const q = lireParametre(p, "q")?.trim();
  const statut = lireParametre(p, "statut");
  const where: Prisma.OrdreTravailWhereInput = {
    ...(statut ? { statut } : {}),
    ...(q
      ? { OR: [{ numero: { contains: q } }, { objet: { contains: q } }, { projet: { nom: { contains: q } } }] }
      : {}),
  };
  return { where, orderBy: { creeLe: "desc" } };
}
