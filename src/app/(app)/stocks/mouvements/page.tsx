import type { Metadata } from "next";
import { ArrowLeftRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { TYPES_MOUVEMENT_STOCK, LIBELLE_TYPE_MOUVEMENT_STOCK } from "@/lib/stocks";
import { formatDate, formatNombre } from "@/lib/utils";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { requeteMouvementsStock } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Badge } from "@/components/ui/badge";
import { BoutonExport } from "@/components/bouton-export";
import { BarreFiltres, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsStocks } from "../onglets";
import { PanneauMouvementStock } from "./panneau";

export const metadata: Metadata = { title: "Mouvements de stock" };
export const dynamic = "force-dynamic";

const TON_TYPE: Record<string, "succes" | "danger" | "info" | "attention"> = {
  ENTREE: "succes", SORTIE: "danger", TRANSFERT: "info", AJUSTEMENT: "attention",
};

export default async function PageMouvementsStock({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("mouvement_stock.lire");
  const parametres = await searchParams;
  const { where } = requeteMouvementsStock(parametres);

  const peutSaisir = peut(session, "mouvement_stock.creer");
  const [mouvements, articles, magasins, projets] = await Promise.all([
    prisma.mouvementStock.findMany({
      where, orderBy: { date: "desc" }, take: 100,
      include: { article: { select: { libelle: true, unite: true } }, magasin: { select: { libelle: true } }, magasinDest: { select: { libelle: true } } },
    }),
    prisma.article.findMany({ where: { archiveLe: null }, select: { id: true, libelle: true, unite: true }, orderBy: { libelle: "asc" } }),
    peutSaisir ? prisma.magasin.findMany({ where: { archiveLe: null }, select: { id: true, libelle: true }, orderBy: { libelle: "asc" } }) : Promise.resolve([]),
    peutSaisir ? prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { creeLe: "desc" } }) : Promise.resolve([]),
  ]);

  return (
    <>
      <EnTetePage titre="Stocks" description="Journal des entrées, sorties, transferts et ajustements." fil={[{ libelle: "Stocks" }, { libelle: "Mouvements" }]} actions={<BoutonExport entite="mouvements-stock" />} />
      <OngletsStocks actif="mouvements" session={session} />

      {peutSaisir && (
        <PanneauMouvementStock
          articles={articles}
          magasins={magasins}
          projets={projets}
        />
      )}

      <BarreFiltres>
        <FiltreListe nom="type" libelle="Type" options={TYPES_MOUVEMENT_STOCK.map((t) => ({ valeur: t, libelle: LIBELLE_TYPE_MOUVEMENT_STOCK[t]! }))} />
        <FiltreListe nom="article" libelle="Article" options={articles.map((a) => ({ valeur: a.id, libelle: a.libelle }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Mouvement</CelluleTete>
              <CelluleTete>Article</CelluleTete>
              <CelluleTete>Magasin</CelluleTete>
              <CelluleTete>Date</CelluleTete>
              <CelluleTete aligneADroite>Quantité</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {mouvements.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide icone={<ArrowLeftRight className="size-5" />} titre={filtresActifs(parametres) ? "Aucun mouvement ne correspond" : "Aucun mouvement"} description="Enregistrez les entrées et sorties pour suivre les stocks." />
              </LigneVide>
            ) : (
              mouvements.map((m) => (
                <LigneTableau key={m.id}>
                  <Cellule>
                    <span className="flex items-center gap-2">
                      <Badge ton={TON_TYPE[m.type] ?? "neutre"}>{LIBELLE_TYPE_MOUVEMENT_STOCK[m.type]}</Badge>
                      <CodePiece>{m.numero}</CodePiece>
                    </span>
                  </Cellule>
                  <Cellule className="text-[var(--texte)]">{m.article.libelle}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">
                    {m.magasin.libelle}{m.magasinDest ? ` → ${m.magasinDest.libelle}` : ""}
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(m.date)}</Cellule>
                  <Cellule aligneADroite className="tabulaire font-medium">
                    {formatNombre(m.quantite)} {m.article.unite}
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
