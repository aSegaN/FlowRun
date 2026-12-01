import type { Metadata } from "next";
import { Package } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { stocksParArticle } from "@/lib/niveaux-stock";
import { CATEGORIES_ARTICLE, LIBELLE_CATEGORIE_ARTICLE, sousLeSeuil, valoriser } from "@/lib/stocks";
import { formatMontant, formatNombre } from "@/lib/utils";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { requeteArticles } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Badge } from "@/components/ui/badge";
import { BoutonExport } from "@/components/bouton-export";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsStocks } from "../onglets";
import { PanneauArticle } from "./panneau";

export const metadata: Metadata = { title: "Articles" };
export const dynamic = "force-dynamic";

export default async function PageArticles({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("article.lire");
  const parametres = await searchParams;
  const { where } = requeteArticles(parametres);

  const [articles, stocks] = await Promise.all([
    prisma.article.findMany({ where, orderBy: { libelle: "asc" } }),
    stocksParArticle(),
  ]);

  return (
    <>
      <EnTetePage
        titre="Stocks"
        description="Catalogue des articles. Le stock et sa valorisation sont calculés depuis les mouvements."
        fil={[{ libelle: "Stocks" }, { libelle: "Articles" }]}
        actions={<BoutonExport entite="articles" />}
      />
      <OngletsStocks actif="articles" session={session} />

      {peut(session, "article.creer") && <PanneauArticle />}

      <BarreFiltres>
        <ChampRecherche placeholder="Libellé, code…" />
        <FiltreListe nom="categorie" libelle="Catégorie" options={CATEGORIES_ARTICLE.map((c) => ({ valeur: c, libelle: LIBELLE_CATEGORIE_ARTICLE[c]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Article</CelluleTete>
              <CelluleTete>Catégorie</CelluleTete>
              <CelluleTete aligneADroite>Stock</CelluleTete>
              <CelluleTete aligneADroite>Mini</CelluleTete>
              <CelluleTete aligneADroite>Prix moyen</CelluleTete>
              <CelluleTete aligneADroite>Valeur</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {articles.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide icone={<Package className="size-5" />} titre={filtresActifs(parametres) ? "Aucun article ne correspond" : "Aucun article"} description="Référencez les consommables, pièces et outillage à suivre en stock." />
              </LigneVide>
            ) : (
              articles.map((a) => {
                const stock = stocks.get(a.id) ?? 0;
                const alerte = sousLeSeuil(stock, a.stockMini);
                return (
                  <LigneTableau key={a.id}>
                    <Cellule>
                      <span className="block font-medium text-[var(--texte)]">{a.libelle}</span>
                      <CodePiece className="mt-0.5">{a.code}</CodePiece>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{LIBELLE_CATEGORIE_ARTICLE[a.categorie] ?? a.categorie}</Cellule>
                    <Cellule aligneADroite>
                      <span className="inline-flex items-center gap-2">
                        {alerte && <Badge ton="danger">Bas</Badge>}
                        <span className={`tabulaire font-medium ${alerte ? "text-[var(--danger-texte)]" : "text-[var(--texte)]"}`}>
                          {formatNombre(stock)} {a.unite}
                        </span>
                      </span>
                    </Cellule>
                    <Cellule aligneADroite className="tabulaire text-[var(--texte-faible)]">{a.stockMini > 0 ? formatNombre(a.stockMini) : "—"}</Cellule>
                    <Cellule aligneADroite className="text-[var(--texte-doux)]">{a.prixMoyen > 0 ? formatMontant(a.prixMoyen, false) : "—"}</Cellule>
                    <Cellule aligneADroite className="tabulaire font-medium">{formatMontant(valoriser(stock, a.prixMoyen), false)}</Cellule>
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
