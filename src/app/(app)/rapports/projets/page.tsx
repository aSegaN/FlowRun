import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerPermission, peut } from "@/lib/autorisation";
import { rapportProjets } from "@/lib/rapports";
import { LIBELLE_STATUT_PROJET, LIBELLE_FAMILLE } from "@/lib/validation";
import { formatMontant, formatMontantCompact } from "@/lib/utils";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur, BarreRepartition } from "@/components/ui/tuile";
import { BadgeStatut } from "@/components/ui/badge";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { GrapheMargesProjets, GrapheRepartition } from "@/components/rapports/graphes";
import { BoutonExportRapport } from "@/components/rapports/bouton-export-rapport";

export const metadata: Metadata = { title: "Rapport projets" };
export const dynamic = "force-dynamic";

export default async function PageRapportProjets() {
  const session = await exigerPermission("rapport.lire");
  if (!peut(session, "projet.lire")) redirect("/refus?p=projet.lire");

  const r = await rapportProjets();

  const tauxMargePrevue = r.carnet > 0 ? Math.round((r.margePrevueActifs / r.carnet) * 100) : 0;
  const tauxMargeReelle =
    r.produitReelTotal > 0 ? Math.round((r.margeReelleTotal / r.produitReelTotal) * 100) : null;

  // Les projets les plus lourds (déjà triés par budget) alimentent le graphique.
  const donneesMarges = r.projets
    .slice(0, 8)
    .map((p) => ({ nom: p.nom, prevue: p.margePrevue, reelle: p.margeReelle }));
  const donneesMetier = r.parMetier.map((m) => ({ libelle: m.libelle, valeur: m.carnet }));
  const repartitionStatut = r.parStatut.map((s) => ({
    libelle: s.libelle,
    valeur: s.nb,
    href: `/projets?statut=${s.cle}`,
  }));

  return (
    <>
      <EnTetePage
        titre="Rapport projets"
        description="Marge prévisionnelle contre marge réelle, carnet en cours et rentabilité consolidée, à date."
        fil={[{ libelle: "Rapports", href: "/rapports" }, { libelle: "Projets" }]}
        actions={peut(session, "rapport.exporter") ? <BoutonExportRapport rapport="projets" /> : undefined}
      />

      {r.nbProjets === 0 ? (
        <Carte>
          <EtatVide
            titre="Aucun projet à analyser"
            description="Dès qu'un projet est créé avec un budget, son prévisionnel et son réel apparaissent ici."
          />
        </Carte>
      ) : (
        <>
          {/* Indicateurs */}
          <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TuileIndicateur
              libelle="Carnet en cours"
              valeur={formatMontantCompact(r.carnet)}
              unite="F CFA"
              precision={`${r.nbActifs} projet${r.nbActifs > 1 ? "s" : ""} actif${r.nbActifs > 1 ? "s" : ""}`}
              icone="Briefcase"
              ton="marque"
            />
            <TuileIndicateur
              libelle="Marge prévisionnelle"
              valeur={formatMontantCompact(r.margePrevueActifs)}
              unite="F CFA"
              precision={r.carnet > 0 ? `${tauxMargePrevue} % du carnet` : "Aucun budget saisi"}
              icone="TrendingUp"
              ton={tauxMargePrevue >= 20 ? "succes" : tauxMargePrevue > 0 ? "attention" : "danger"}
            />
            <TuileIndicateur
              libelle="Produit réel facturé"
              valeur={formatMontantCompact(r.produitReelTotal)}
              unite="F CFA"
              precision={`${formatMontantCompact(r.coutsReelsTotal)} de coûts réels`}
              icone="ReceiptText"
              ton="info"
            />
            <TuileIndicateur
              libelle="Marge réelle"
              valeur={formatMontantCompact(r.margeReelleTotal)}
              unite="F CFA"
              precision={
                tauxMargeReelle !== null ? `${tauxMargeReelle} % du produit` : "Rien de facturé"
              }
              icone="PiggyBank"
              ton={r.margeReelleTotal > 0 ? "succes" : r.margeReelleTotal < 0 ? "danger" : "neutre"}
            />
          </section>

          {/* Graphiques */}
          <section className="mb-6 grid gap-4 lg:grid-cols-3">
            <Carte className="lg:col-span-2">
              <EnTeteCarte
                titre="Marge prévue contre marge réelle"
                description="Les huit projets au plus gros budget."
              />
              <CorpsCarte>
                <GrapheMargesProjets data={donneesMarges} />
              </CorpsCarte>
            </Carte>
            <Carte>
              <EnTeteCarte titre="Carnet par métier" description="Projets actifs, par budget de vente." />
              <CorpsCarte>
                <GrapheRepartition data={donneesMetier} />
              </CorpsCarte>
            </Carte>
          </section>

          <section className="mb-6 grid gap-4 lg:grid-cols-3">
            <Carte className="lg:col-span-1">
              <EnTeteCarte titre="Portefeuille par statut" />
              <CorpsCarte>
                <BarreRepartition lignes={repartitionStatut} total={r.nbProjets} />
              </CorpsCarte>
            </Carte>

            <Carte className="lg:col-span-2">
              <EnTeteCarte
                titre="Avancement moyen"
                description="Sur les projets actifs."
              />
              <CorpsCarte>
                <div className="flex items-center gap-4">
                  <span className="tabulaire text-[32px] leading-none font-semibold text-[var(--texte)]">
                    {r.avancementMoyen} %
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-douce)]">
                    <span
                      className="block h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(r.avancementMoyen, 2)}%` }}
                    />
                  </span>
                </div>
              </CorpsCarte>
            </Carte>
          </section>

          {/* Tableau prévu / réel */}
          <CadreTableau>
            <Tableau>
              <TeteTableau>
                <tr>
                  <CelluleTete>Projet</CelluleTete>
                  <CelluleTete>Statut</CelluleTete>
                  <CelluleTete aligneADroite>Budget vente</CelluleTete>
                  <CelluleTete aligneADroite>Marge prévue</CelluleTete>
                  <CelluleTete aligneADroite>Produit réel</CelluleTete>
                  <CelluleTete aligneADroite>Marge réelle</CelluleTete>
                  <CelluleTete aligneADroite>Écart</CelluleTete>
                </tr>
              </TeteTableau>
              <CorpsTableau>
                {r.projets.length === 0 ? (
                  <LigneVide colonnes={7}>
                    <EtatVide titre="Aucun projet" description="Rien à afficher." />
                  </LigneVide>
                ) : (
                  r.projets.map((p) => {
                    const ecart = p.margeReelle - p.margePrevue;
                    return (
                      <LigneTableau key={p.id} interactive>
                        <Cellule>
                          <Link href={`/projets/${p.id}`} className="group block">
                            <span className="block font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                              {p.nom}
                            </span>
                            <span className="mt-0.5 flex items-center gap-2">
                              <CodePiece>{p.code}</CodePiece>
                              <span className="text-[11.5px] text-[var(--texte-faible)]">
                                {LIBELLE_FAMILLE[p.famille] ?? p.famille}
                              </span>
                            </span>
                          </Link>
                        </Cellule>
                        <Cellule>
                          <BadgeStatut statut={p.statut} libelle={LIBELLE_STATUT_PROJET[p.statut]} />
                        </Cellule>
                        <Cellule aligneADroite className="tabulaire text-[var(--texte-doux)]">
                          {formatMontant(p.budgetVente, false)}
                        </Cellule>
                        <Cellule aligneADroite className="tabulaire text-[var(--texte-doux)]">
                          {formatMontant(p.margePrevue, false)}
                        </Cellule>
                        <Cellule aligneADroite className="tabulaire text-[var(--texte-doux)]">
                          {formatMontant(p.produitReel, false)}
                        </Cellule>
                        <Cellule
                          aligneADroite
                          className={
                            p.margeReelle >= 0
                              ? "tabulaire font-medium text-[var(--succes-texte)]"
                              : "tabulaire font-medium text-[var(--danger-texte)]"
                          }
                        >
                          {formatMontant(p.margeReelle, false)}
                        </Cellule>
                        <Cellule
                          aligneADroite
                          className={
                            ecart >= 0
                              ? "tabulaire text-[var(--succes-texte)]"
                              : "tabulaire text-[var(--danger-texte)]"
                          }
                        >
                          {ecart >= 0 ? "+" : ""}
                          {formatMontant(ecart, false)}
                        </Cellule>
                      </LigneTableau>
                    );
                  })
                )}
              </CorpsTableau>
            </Tableau>
          </CadreTableau>

          <p className="mt-4 text-[12px] leading-5 text-[var(--texte-faible)]">
            Réel = factures clients HT (hors avoirs) face aux coûts imputés (dépenses approuvées ou
            payées + factures fournisseurs HT). Le prévisionnel vient des budgets saisis sur chaque
            projet. Carnet et marge prévisionnelle portent sur les projets actifs (en préparation, en
            cours, suspendus).
          </p>
        </>
      )}
    </>
  );
}
