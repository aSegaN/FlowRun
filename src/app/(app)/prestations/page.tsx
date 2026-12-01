import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_FAMILLE, FAMILLES, NATURES_PRESTATION, LIBELLE_NATURE_PRESTATION } from "@/lib/validation";
import { formatMontant } from "@/lib/utils";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requetePrestations } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Prestations" };
export const dynamic = "force-dynamic";

export default async function PagePrestations({
  searchParams,
}: {
  searchParams: Promise<ParametresListe>;
}) {
  const session = await exigerPermission("prestation.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requetePrestations(parametres);

  const total = await prisma.prestation.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const prestations = await prisma.prestation.findMany({
    where,
    orderBy,
    skip,
    take,
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "prestation.creer");

  return (
    <>
      <EnTetePage
        titre="Catalogue de prestations"
        description="Lignes reutilisables sur les devis, les commandes et les factures. Le coût standard sert de base au calcul de marge prévisionnelle."
        actions={
          <>
            <BoutonExport entite="prestations" />
            {peutCreer && (
              <Link href="/prestations/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouvelle prestation
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Libelle, code, description…" />
        <FiltreListe
          nom="famille"
          libelle="Metier"
          options={FAMILLES.map((f) => ({ valeur: f, libelle: LIBELLE_FAMILLE[f]! }))}
        />
        <FiltreListe
          nom="nature"
          libelle="Nature"
          options={NATURES_PRESTATION.map((n) => ({ valeur: n, libelle: LIBELLE_NATURE_PRESTATION[n]! }))}
        />
        <FiltreListe nom="archives" libelle="État" options={[{ valeur: "1", libelle: "Archives uniquement" }]} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="libelle" libelle="Prestation" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="famille" libelle="Metier" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Nature</CelluleTete>
              <CelluleTete aligneADroite>Unité</CelluleTete>
              <CelluleTriable champ="prixUnitaire" libelle="Prix HT" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              <CelluleTete aligneADroite>Coût standard</CelluleTete>
              <CelluleTete aligneADroite>Marge</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {prestations.length === 0 ? (
              <LigneVide colonnes={7}>
                <EtatVide
                  icone={<ListChecks className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucune prestation ne correspond" : "Catalogue vide"}
                  description="Saisissez vos prestations recurrentes pour construire un devis en quelques clics."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/prestations/nouveau">
                        <Bouton taille="sm">Créer la premiere prestation</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              prestations.map((p) => {
                const marge = p.prixUnitaire - p.coutStandard;
                const taux = p.prixUnitaire > 0 ? Math.round((marge / p.prixUnitaire) * 100) : null;
                return (
                  <LigneTableau key={p.id} interactive>
                    <Cellule>
                      <Link href={`/prestations/${p.id}`} className="group block">
                        <span className="block font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                          {p.libelle}
                        </span>
                        <CodePiece className="mt-0.5">{p.code}</CodePiece>
                      </Link>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{LIBELLE_FAMILLE[p.famille]}</Cellule>
                    <Cellule>
                      <Badge ton="neutre">{LIBELLE_NATURE_PRESTATION[p.nature] ?? p.nature}</Badge>
                    </Cellule>
                    <Cellule aligneADroite className="text-[var(--texte-doux)]">{p.unite}</Cellule>
                    <Cellule aligneADroite className="font-medium">{formatMontant(p.prixUnitaire, false)}</Cellule>
                    <Cellule aligneADroite className="text-[var(--texte-doux)]">
                      {formatMontant(p.coutStandard, false)}
                    </Cellule>
                    <Cellule aligneADroite>
                      <span
                        className={
                          marge >= 0 ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]"
                        }
                      >
                        {formatMontant(marge, false)}
                        {taux !== null && (
                          <span className="ml-1.5 text-[11.5px] text-[var(--texte-faible)]">{taux} %</span>
                        )}
                      </span>
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="prestation" />
      </CadreTableau>
    </>
  );
}
