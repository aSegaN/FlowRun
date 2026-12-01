import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { nomsSites } from "@/lib/noms";
import { requeteRisques } from "@/lib/exports/requetes";
import {
  CATEGORIES_RISQUE, LIBELLE_CATEGORIE_RISQUE, STATUTS_RISQUE, LIBELLE_STATUT_RISQUE,
  niveauCriticite, LIBELLE_NIVEAU_CRITICITE,
} from "@/lib/qhse";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { BarreFiltres, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsQhse } from "../onglets";
import { PanneauRisque, StatutRisque } from "./panneau";

export const metadata: Metadata = { title: "Registre des risques" };
export const dynamic = "force-dynamic";

const TON_NIVEAU: Record<string, "neutre" | "attention" | "danger"> = {
  FAIBLE: "neutre", MOYEN: "attention", ELEVE: "danger", MAJEUR: "danger",
};

export default async function PageRisques({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("risque.lire");
  const parametres = await searchParams;
  const { where } = requeteRisques(parametres);

  const [risques, sitesRef, projets] = await Promise.all([
    prisma.risque.findMany({ where, orderBy: [{ criticite: "desc" }, { creeLe: "desc" }] }),
    peut(session, "risque.creer") ? prisma.site.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }) : Promise.resolve([]),
    peut(session, "risque.creer") ? prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { creeLe: "desc" } }) : Promise.resolve([]),
  ]);
  const sites = await nomsSites(risques.map((r) => r.siteId));
  const peutModifier = peut(session, "risque.modifier");

  return (
    <>
      <EnTetePage titre="QHSE" description="Registre des risques, hiérarchisés par criticité (probabilité × gravité)." fil={[{ libelle: "QHSE" }, { libelle: "Risques" }]} actions={<BoutonExport entite="risques" />} />
      <OngletsQhse actif="risques" session={session} />

      {peut(session, "risque.creer") && <PanneauRisque sites={sitesRef} projets={projets} />}

      <BarreFiltres>
        <FiltreListe nom="categorie" libelle="Catégorie" options={CATEGORIES_RISQUE.map((c) => ({ valeur: c, libelle: LIBELLE_CATEGORIE_RISQUE[c]! }))} />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_RISQUE.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_RISQUE[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Risque</CelluleTete>
              <CelluleTete>Catégorie</CelluleTete>
              <CelluleTete aligneADroite>P × G</CelluleTete>
              <CelluleTete aligneADroite>Criticité</CelluleTete>
              <CelluleTete>Statut</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {risques.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide icone={<ShieldCheck className="size-5" />} titre={filtresActifs(parametres) ? "Aucun risque ne correspond" : "Registre vide"} description="Identifiez et cotez les risques pour les maîtriser." />
              </LigneVide>
            ) : (
              risques.map((r) => {
                const niveau = niveauCriticite(r.criticite);
                return (
                  <LigneTableau key={r.id}>
                    <Cellule>
                      <span className="block text-[13.5px] font-medium text-[var(--texte)]">{r.libelle}</span>
                      <CodePiece className="mt-0.5">{r.numero}</CodePiece>
                      {r.siteId && <span className="ml-2 text-[12px] text-[var(--texte-faible)]">{sites.get(r.siteId)}</span>}
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{LIBELLE_CATEGORIE_RISQUE[r.categorie]}</Cellule>
                    <Cellule aligneADroite className="tabulaire text-[var(--texte-doux)]">{r.probabilite} × {r.gravite}</Cellule>
                    <Cellule aligneADroite>
                      <Badge ton={TON_NIVEAU[niveau] ?? "neutre"}>{r.criticite} · {LIBELLE_NIVEAU_CRITICITE[niveau]}</Badge>
                    </Cellule>
                    <Cellule>
                      {peutModifier ? <StatutRisque id={r.id} statut={r.statut} /> : <BadgeStatut statut={r.statut} libelle={LIBELLE_STATUT_RISQUE[r.statut]} />}
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
