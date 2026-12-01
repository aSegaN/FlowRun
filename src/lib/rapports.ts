import "server-only";
import { prisma } from "@/lib/prisma";
import { LIBELLE_FAMILLE, LIBELLE_STATUT_PROJET, STATUTS_PROJET, FAMILLES } from "@/lib/validation";
import { STATUTS_DEVIS, LIBELLE_STATUT_VENTE } from "@/lib/ventes";
import { soldesComptes } from "@/lib/tresorerie";

/**
 * Agrégations du rapport Projets. Tout est calculé en requêtes groupées
 * (`groupBy` par projet) plutôt qu'en bouclant `rentabiliteProjet` sur chaque
 * projet : une poignée de requêtes au lieu de 5 × N, donc pas d'effet N+1.
 *
 * Le réel reprend exactement la logique de `src/lib/rentabilite.ts` :
 *  - produit = factures client HT (hors annulées) − avoirs HT ;
 *  - coûts = dépenses HT approuvées/payées + factures fournisseurs HT imputées.
 */

/** Projets « actifs » : ceux qui pèsent sur le carnet en cours. */
const STATUTS_ACTIFS = ["EN_PREPARATION", "EN_COURS", "SUSPENDU"];

export type LigneProjet = {
  id: string;
  code: string;
  nom: string;
  famille: string;
  statut: string;
  avancement: number;
  client: string | null;
  actif: boolean;
  budgetVente: number;
  budgetCout: number;
  margePrevue: number;
  produitReel: number;
  coutsReels: number;
  margeReelle: number;
};

export type RepartitionMetier = { cle: string; libelle: string; carnet: number; nb: number };
export type RepartitionStatut = { cle: string; libelle: string; nb: number; budget: number };

export type RapportProjets = {
  projets: LigneProjet[];
  nbProjets: number;
  nbActifs: number;
  carnet: number;
  budgetCoutActifs: number;
  margePrevueActifs: number;
  produitReelTotal: number;
  coutsReelsTotal: number;
  margeReelleTotal: number;
  avancementMoyen: number;
  parMetier: RepartitionMetier[];
  parStatut: RepartitionStatut[];
};

function sommeParProjet(
  rows: { projetId: string | null; _sum: { totalHT?: number | null; montantHT?: number | null } }[],
): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) {
    if (!r.projetId) continue;
    m.set(r.projetId, (r._sum.totalHT ?? r._sum.montantHT ?? 0));
  }
  return m;
}

export async function rapportProjets(): Promise<RapportProjets> {
  const projets = await prisma.projet.findMany({
    where: { archiveLe: null },
    include: { client: { select: { raisonSociale: true } } },
    orderBy: { budgetVente: "desc" },
  });

  const ids = projets.map((p) => p.id);

  const [facturesHT, avoirsHT, depensesHT, facturesFournHT] = ids.length
    ? await Promise.all([
        prisma.pieceVente.groupBy({
          by: ["projetId"],
          where: { projetId: { in: ids }, type: { in: ["FACTURE", "FACTURE_ACOMPTE"] }, statut: { not: "ANNULEE" } },
          _sum: { totalHT: true },
        }),
        prisma.pieceVente.groupBy({
          by: ["projetId"],
          where: { projetId: { in: ids }, type: "AVOIR", statut: { not: "ANNULE" } },
          _sum: { totalHT: true },
        }),
        prisma.depense.groupBy({
          by: ["projetId"],
          where: { projetId: { in: ids }, statut: { in: ["APPROUVEE", "PAYEE"] } },
          _sum: { montantHT: true },
        }),
        prisma.pieceAchat.groupBy({
          by: ["projetId"],
          where: { projetId: { in: ids }, type: "FACTURE_FOURNISSEUR", statut: { not: "ANNULEE" } },
          _sum: { totalHT: true },
        }),
      ])
    : [[], [], [], []];

  const mFactures = sommeParProjet(facturesHT);
  const mAvoirs = sommeParProjet(avoirsHT);
  const mDepenses = sommeParProjet(depensesHT);
  const mFournisseurs = sommeParProjet(facturesFournHT);

  const lignes: LigneProjet[] = projets.map((p) => {
    const produitReel = (mFactures.get(p.id) ?? 0) - (mAvoirs.get(p.id) ?? 0);
    const coutsReels = (mDepenses.get(p.id) ?? 0) + (mFournisseurs.get(p.id) ?? 0);
    return {
      id: p.id,
      code: p.code,
      nom: p.nom,
      famille: p.famille,
      statut: p.statut,
      avancement: p.avancement,
      client: p.client?.raisonSociale ?? null,
      actif: STATUTS_ACTIFS.includes(p.statut),
      budgetVente: p.budgetVente,
      budgetCout: p.budgetCout,
      margePrevue: p.budgetVente - p.budgetCout,
      produitReel,
      coutsReels,
      margeReelle: produitReel - coutsReels,
    };
  });

  const actifs = lignes.filter((l) => l.actif);
  const carnet = actifs.reduce((s, l) => s + l.budgetVente, 0);
  const budgetCoutActifs = actifs.reduce((s, l) => s + l.budgetCout, 0);
  const produitReelTotal = lignes.reduce((s, l) => s + l.produitReel, 0);
  const coutsReelsTotal = lignes.reduce((s, l) => s + l.coutsReels, 0);
  const avancementMoyen = actifs.length
    ? Math.round(actifs.reduce((s, l) => s + l.avancement, 0) / actifs.length)
    : 0;

  const parMetier: RepartitionMetier[] = FAMILLES.map((f) => {
    const duMetier = actifs.filter((l) => l.famille === f);
    return {
      cle: f,
      libelle: LIBELLE_FAMILLE[f] ?? f,
      carnet: duMetier.reduce((s, l) => s + l.budgetVente, 0),
      nb: duMetier.length,
    };
  }).filter((r) => r.nb > 0);

  const parStatut: RepartitionStatut[] = STATUTS_PROJET.map((st) => {
    const duStatut = lignes.filter((l) => l.statut === st);
    return {
      cle: st,
      libelle: LIBELLE_STATUT_PROJET[st] ?? st,
      nb: duStatut.length,
      budget: duStatut.reduce((s, l) => s + l.budgetVente, 0),
    };
  }).filter((r) => r.nb > 0);

  return {
    projets: lignes,
    nbProjets: lignes.length,
    nbActifs: actifs.length,
    carnet,
    budgetCoutActifs,
    margePrevueActifs: carnet - budgetCoutActifs,
    produitReelTotal,
    coutsReelsTotal,
    margeReelleTotal: produitReelTotal - coutsReelsTotal,
    avancementMoyen,
    parMetier,
    parStatut,
  };
}

// ===========================================================================
// Rapport financier
// ===========================================================================

export type PointMensuel = { cle: string; mois: string; caFacture: number; encaisse: number; decaisse: number };
export type TrancheAnciennete = { cle: string; libelle: string; montant: number; nb: number };
export type TopClient = { id: string; nom: string; caFacture: number };

export type RapportFinancier = {
  caFactureTotal: number;
  encaisseTotal: number;
  creancesTotal: number;
  tresorerie: number;
  decaisseTotal: number;
  serie: PointMensuel[];
  aging: TrancheAnciennete[];
  topClients: TopClient[];
};

const TYPES_FACTURE = ["FACTURE", "FACTURE_ACOMPTE"];
// Décaissements « métier » (on exclut les virements internes, qui ne sont pas une sortie d'argent).
const NATURES_DECAISSEMENT = ["DEPENSE", "NOTE_FRAIS", "PAIEMENT_FOURNISSEUR"];

function cleMois(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Douze derniers mois (du plus ancien au plus récent), avec libellé court. */
function douzeMois(): { cle: string; mois: string; debut: Date }[] {
  const fmt = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" });
  const base = new Date();
  const liste: { cle: string; mois: string; debut: Date }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    liste.push({ cle: cleMois(d), mois: fmt.format(d), debut: d });
  }
  return liste;
}

export async function rapportFinancier(): Promise<RapportFinancier> {
  const mois = douzeMois();
  const depuis = mois[0]!.debut;

  const [factures, encaissements, decaissements, comptes] = await Promise.all([
    prisma.pieceVente.findMany({
      where: { type: { in: TYPES_FACTURE }, statut: { not: "ANNULEE" }, date: { gte: depuis } },
      select: { date: true, totalHT: true },
    }),
    prisma.mouvement.findMany({
      where: { sens: "ENTREE", nature: "ENCAISSEMENT_CLIENT", annuleLe: null, date: { gte: depuis } },
      select: { date: true, montant: true },
    }),
    prisma.mouvement.findMany({
      where: { sens: "SORTIE", nature: { in: NATURES_DECAISSEMENT }, annuleLe: null, date: { gte: depuis } },
      select: { date: true, montant: true },
    }),
    soldesComptes(),
  ]);

  // Agrégation mensuelle.
  const parMois = new Map<string, PointMensuel>();
  for (const m of mois) parMois.set(m.cle, { cle: m.cle, mois: m.mois, caFacture: 0, encaisse: 0, decaisse: 0 });
  for (const f of factures) {
    const p = parMois.get(cleMois(f.date));
    if (p) p.caFacture += f.totalHT;
  }
  for (const e of encaissements) {
    const p = parMois.get(cleMois(e.date));
    if (p) p.encaisse += e.montant;
  }
  for (const d of decaissements) {
    const p = parMois.get(cleMois(d.date));
    if (p) p.decaisse += d.montant;
  }
  const serie = mois.map((m) => parMois.get(m.cle)!);

  // Totaux « tout l'historique » et créances (reste à payer).
  const [caTous, encTous, decTous, facturesOuvertes, encParFacture, avoirsParFacture, topClientsAgg] =
    await Promise.all([
      prisma.pieceVente.aggregate({
        where: { type: { in: TYPES_FACTURE }, statut: { not: "ANNULEE" } },
        _sum: { totalHT: true },
      }),
      prisma.mouvement.aggregate({
        where: { sens: "ENTREE", nature: "ENCAISSEMENT_CLIENT", annuleLe: null },
        _sum: { montant: true },
      }),
      prisma.mouvement.aggregate({
        where: { sens: "SORTIE", nature: { in: NATURES_DECAISSEMENT }, annuleLe: null },
        _sum: { montant: true },
      }),
      prisma.pieceVente.findMany({
        where: { type: { in: TYPES_FACTURE }, statut: { not: "ANNULEE" } },
        select: { id: true, totalTTC: true, dateEcheance: true },
      }),
      prisma.mouvement.groupBy({
        by: ["pieceVenteId"],
        where: { sens: "ENTREE", annuleLe: null, pieceVenteId: { not: null } },
        _sum: { montant: true },
      }),
      prisma.pieceVente.groupBy({
        by: ["pieceSourceId"],
        where: { type: "AVOIR", statut: { not: "ANNULE" }, pieceSourceId: { not: null } },
        _sum: { totalTTC: true },
      }),
      prisma.pieceVente.groupBy({
        by: ["clientId"],
        where: { type: { in: TYPES_FACTURE }, statut: { not: "ANNULEE" } },
        _sum: { totalHT: true },
      }),
    ]);

  const regleParFacture = new Map<string, number>();
  for (const e of encParFacture) if (e.pieceVenteId) regleParFacture.set(e.pieceVenteId, e._sum.montant ?? 0);
  for (const a of avoirsParFacture)
    if (a.pieceSourceId)
      regleParFacture.set(a.pieceSourceId, (regleParFacture.get(a.pieceSourceId) ?? 0) + (a._sum.totalTTC ?? 0));

  // Ancienneté des créances (reste à payer > 0).
  const maintenant = new Date();
  const jour = 1000 * 60 * 60 * 24;
  const tranches: Record<string, TrancheAnciennete> = {
    NON_ECHU: { cle: "NON_ECHU", libelle: "Non échu", montant: 0, nb: 0 },
    T0_30: { cle: "T0_30", libelle: "1 – 30 j", montant: 0, nb: 0 },
    T31_60: { cle: "T31_60", libelle: "31 – 60 j", montant: 0, nb: 0 },
    T61_90: { cle: "T61_90", libelle: "61 – 90 j", montant: 0, nb: 0 },
    T90: { cle: "T90", libelle: "+ 90 j", montant: 0, nb: 0 },
  };
  let creancesTotal = 0;
  for (const f of facturesOuvertes) {
    const reste = f.totalTTC - (regleParFacture.get(f.id) ?? 0);
    if (reste <= 0) continue;
    creancesTotal += reste;
    const retard = f.dateEcheance ? Math.floor((maintenant.getTime() - f.dateEcheance.getTime()) / jour) : -1;
    const t =
      retard <= 0 ? tranches.NON_ECHU
        : retard <= 30 ? tranches.T0_30
        : retard <= 60 ? tranches.T31_60
        : retard <= 90 ? tranches.T61_90
        : tranches.T90;
    t!.montant += reste;
    t!.nb += 1;
  }

  // Top clients par CA facturé.
  const idsClients = topClientsAgg.map((c) => c.clientId).filter((x): x is string => Boolean(x));
  const nomsClients = idsClients.length
    ? await prisma.tiers.findMany({ where: { id: { in: idsClients } }, select: { id: true, raisonSociale: true } })
    : [];
  const nomParId = new Map(nomsClients.map((c) => [c.id, c.raisonSociale]));
  const topClients: TopClient[] = topClientsAgg
    .filter((c) => c.clientId && (c._sum.totalHT ?? 0) > 0)
    .map((c) => ({ id: c.clientId!, nom: nomParId.get(c.clientId!) ?? "—", caFacture: c._sum.totalHT ?? 0 }))
    .sort((a, b) => b.caFacture - a.caFacture)
    .slice(0, 6);

  return {
    caFactureTotal: caTous._sum.totalHT ?? 0,
    encaisseTotal: encTous._sum.montant ?? 0,
    creancesTotal,
    tresorerie: comptes.reduce((s, c) => s + c.solde, 0),
    decaisseTotal: decTous._sum.montant ?? 0,
    serie,
    aging: Object.values(tranches),
    topClients,
  };
}

// ===========================================================================
// Rapport commercial — activité des 12 derniers mois
// ===========================================================================

export type EtapeEntonnoir = { cle: string; libelle: string; nb: number; montant: number };
export type PointPipeline = { cle: string; mois: string; devis: number; commandes: number; factures: number };
export type RepartitionDevis = { cle: string; libelle: string; nb: number };

export type RapportCommercial = {
  devisEmis: { nb: number; montant: number };
  devisAcceptes: { nb: number; montant: number };
  commandes: { nb: number; montant: number };
  factures: { nb: number; montant: number };
  tauxAcceptation: number | null;
  tauxFacturation: number | null;
  entonnoir: EtapeEntonnoir[];
  serie: PointPipeline[];
  parStatutDevis: RepartitionDevis[];
  topClients: TopClient[];
};

const STATUTS_DEVIS_ACCEPTE = ["ACCEPTE", "TRANSFORME"];

export async function rapportCommercial(): Promise<RapportCommercial> {
  const mois = douzeMois();
  const depuis = mois[0]!.debut;

  const [devisRows, commandeRows, factureRows] = await Promise.all([
    prisma.pieceVente.findMany({
      where: { type: { in: ["DEVIS", "PROFORMA"] }, date: { gte: depuis } },
      select: { date: true, totalHT: true, statut: true },
    }),
    prisma.pieceVente.findMany({
      where: { type: "COMMANDE", statut: { not: "ANNULEE" }, date: { gte: depuis } },
      select: { date: true, totalHT: true },
    }),
    prisma.pieceVente.findMany({
      where: { type: { in: ["FACTURE", "FACTURE_ACOMPTE"] }, statut: { not: "ANNULEE" }, date: { gte: depuis } },
      select: { date: true, totalHT: true, clientId: true },
    }),
  ]);

  // Devis émis = hors brouillon ; acceptés = acceptés ou transformés en commande.
  const devisEmisRows = devisRows.filter((d) => d.statut !== "BROUILLON");
  const devisAcceptesRows = devisRows.filter((d) => STATUTS_DEVIS_ACCEPTE.includes(d.statut));

  const total = (rows: { totalHT: number }[]) => rows.reduce((s, r) => s + r.totalHT, 0);
  const devisEmis = { nb: devisEmisRows.length, montant: total(devisEmisRows) };
  const devisAcceptes = { nb: devisAcceptesRows.length, montant: total(devisAcceptesRows) };
  const commandes = { nb: commandeRows.length, montant: total(commandeRows) };
  const factures = { nb: factureRows.length, montant: total(factureRows) };

  const entonnoir: EtapeEntonnoir[] = [
    { cle: "DEVIS", libelle: "Devis émis", ...devisEmis },
    { cle: "ACCEPTE", libelle: "Devis acceptés", ...devisAcceptes },
    { cle: "COMMANDE", libelle: "Commandes", ...commandes },
    { cle: "FACTURE", libelle: "Factures", ...factures },
  ];

  // Pipeline mensuel (montants HT).
  const parMois = new Map<string, PointPipeline>();
  for (const m of mois) parMois.set(m.cle, { cle: m.cle, mois: m.mois, devis: 0, commandes: 0, factures: 0 });
  for (const d of devisEmisRows) {
    const p = parMois.get(cleMois(d.date));
    if (p) p.devis += d.totalHT;
  }
  for (const c of commandeRows) {
    const p = parMois.get(cleMois(c.date));
    if (p) p.commandes += c.totalHT;
  }
  for (const f of factureRows) {
    const p = parMois.get(cleMois(f.date));
    if (p) p.factures += f.totalHT;
  }
  const serie = mois.map((m) => parMois.get(m.cle)!);

  // Répartition des devis par statut.
  const compteStatut = new Map<string, number>();
  for (const d of devisRows) compteStatut.set(d.statut, (compteStatut.get(d.statut) ?? 0) + 1);
  const parStatutDevis: RepartitionDevis[] = STATUTS_DEVIS.map((st) => ({
    cle: st,
    libelle: LIBELLE_STATUT_VENTE[st] ?? st,
    nb: compteStatut.get(st) ?? 0,
  })).filter((r) => r.nb > 0);

  // Top clients par CA facturé (sur la période).
  const caParClient = new Map<string, number>();
  for (const f of factureRows) {
    if (!f.clientId) continue;
    caParClient.set(f.clientId, (caParClient.get(f.clientId) ?? 0) + f.totalHT);
  }
  const idsClients = [...caParClient.keys()];
  const noms = idsClients.length
    ? await prisma.tiers.findMany({ where: { id: { in: idsClients } }, select: { id: true, raisonSociale: true } })
    : [];
  const nomParId = new Map(noms.map((c) => [c.id, c.raisonSociale]));
  const topClients: TopClient[] = idsClients
    .map((id) => ({ id, nom: nomParId.get(id) ?? "—", caFacture: caParClient.get(id) ?? 0 }))
    .filter((c) => c.caFacture > 0)
    .sort((a, b) => b.caFacture - a.caFacture)
    .slice(0, 6);

  return {
    devisEmis,
    devisAcceptes,
    commandes,
    factures,
    tauxAcceptation: devisEmis.nb > 0 ? Math.round((devisAcceptes.nb / devisEmis.nb) * 100) : null,
    tauxFacturation: commandes.nb > 0 ? Math.round((factures.nb / commandes.nb) * 100) : null,
    entonnoir,
    serie,
    parStatutDevis,
    topClients,
  };
}
