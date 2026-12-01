import { NextResponse } from "next/server";
import { lireSession } from "@/lib/session";
import { peut } from "@/lib/autorisation";
import { tracer } from "@/lib/audit";
import { versCsv, nomFichierExport, type ColonneExport } from "@/lib/export";
import { rapportProjets, rapportFinancier, rapportCommercial } from "@/lib/rapports";
import { LIBELLE_STATUT_PROJET, LIBELLE_FAMILLE } from "@/lib/validation";

/**
 * Export CSV des rapports. Chaque rapport exporte son tableau principal :
 *  - projets : le détail prévu / réel par projet ;
 *  - finances : les flux mensuels (CA facturé, encaissé, décaissé) ;
 *  - commercial : le pipeline mensuel (devis, commandes, factures).
 *
 * Verrou : la permission `rapport.exporter` (le même module que l'écran) plus
 * la permission métier qui ouvre déjà la lecture du rapport correspondant.
 * Chaque export est tracé au journal d'audit.
 */

type DefinitionRapportExport = {
  titre: string;
  /** Permissions métier exigées en plus de `rapport.exporter`. */
  domaine: string[];
  produire: () => Promise<string>;
};

async function csvProjets(): Promise<string> {
  const r = await rapportProjets();
  const colonnes: ColonneExport<(typeof r.projets)[number]>[] = [
    { entete: "Code", valeur: (p) => p.code },
    { entete: "Projet", valeur: (p) => p.nom },
    { entete: "Métier", valeur: (p) => LIBELLE_FAMILLE[p.famille] ?? p.famille },
    { entete: "Statut", valeur: (p) => LIBELLE_STATUT_PROJET[p.statut] ?? p.statut },
    { entete: "Client", valeur: (p) => p.client ?? "" },
    { entete: "Avancement (%)", valeur: (p) => p.avancement },
    { entete: "Budget vente (F CFA)", valeur: (p) => p.budgetVente },
    { entete: "Budget coût (F CFA)", valeur: (p) => p.budgetCout },
    { entete: "Marge prévue (F CFA)", valeur: (p) => p.margePrevue },
    { entete: "Produit réel (F CFA)", valeur: (p) => p.produitReel },
    { entete: "Coûts réels (F CFA)", valeur: (p) => p.coutsReels },
    { entete: "Marge réelle (F CFA)", valeur: (p) => p.margeReelle },
    { entete: "Écart (F CFA)", valeur: (p) => p.margeReelle - p.margePrevue },
  ];
  return versCsv(colonnes, r.projets);
}

async function csvFinances(): Promise<string> {
  const r = await rapportFinancier();
  const colonnes: ColonneExport<(typeof r.serie)[number]>[] = [
    { entete: "Mois", valeur: (m) => m.mois },
    { entete: "CA facturé (F CFA)", valeur: (m) => m.caFacture },
    { entete: "Encaissé (F CFA)", valeur: (m) => m.encaisse },
    { entete: "Décaissé (F CFA)", valeur: (m) => m.decaisse },
  ];
  return versCsv(colonnes, r.serie);
}

async function csvCommercial(): Promise<string> {
  const r = await rapportCommercial();
  const colonnes: ColonneExport<(typeof r.serie)[number]>[] = [
    { entete: "Mois", valeur: (m) => m.mois },
    { entete: "Devis émis (F CFA)", valeur: (m) => m.devis },
    { entete: "Commandes (F CFA)", valeur: (m) => m.commandes },
    { entete: "Factures (F CFA)", valeur: (m) => m.factures },
  ];
  return versCsv(colonnes, r.serie);
}

const RAPPORTS: Record<string, DefinitionRapportExport> = {
  projets: { titre: "Rapport projets", domaine: ["projet.lire"], produire: csvProjets },
  finances: {
    titre: "Rapport financier",
    domaine: ["facture.lire", "mouvement.lire"],
    produire: csvFinances,
  },
  commercial: { titre: "Rapport commercial", domaine: ["devis.lire"], produire: csvCommercial },
};

export async function GET(_requete: Request, { params }: { params: Promise<{ rapport: string }> }) {
  const { rapport } = await params;
  const def = Object.prototype.hasOwnProperty.call(RAPPORTS, rapport) ? RAPPORTS[rapport] : undefined;
  if (!def) {
    return NextResponse.json({ erreur: "Rapport inconnu." }, { status: 404 });
  }

  const session = await lireSession();
  if (!session) {
    return NextResponse.json({ erreur: "Authentification requise." }, { status: 401 });
  }
  if (!peut(session, "rapport.exporter") || !def.domaine.every((p) => peut(session, p))) {
    await tracer({
      action: "ACCES_REFUSE",
      entite: `Rapport:${rapport}`,
      session,
      resume: `Export de rapport refusé : permissions manquantes (${rapport}).`,
    });
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const contenu = await def.produire();
  await tracer({
    action: "EXPORT",
    entite: `Rapport:${rapport}`,
    session,
    resume: `Export CSV « ${def.titre} ».`,
  });

  const nom = nomFichierExport(def.titre, "csv");
  const octets = new TextEncoder().encode(contenu);
  return new NextResponse(octets, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Length": String(octets.byteLength),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nom)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
