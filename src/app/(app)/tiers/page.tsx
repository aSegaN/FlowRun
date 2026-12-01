import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Building2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_NATURE_TIERS, NATURES_TIERS } from "@/lib/validation";
import { formatMontant, listeDepuisTexte } from "@/lib/utils";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteTiers } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Clients et fournisseurs" };
export const dynamic = "force-dynamic";

export default async function PageTiers({
  searchParams,
}: {
  searchParams: Promise<ParametresListe>;
}) {
  const session = await exigerPermission("tiers.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteTiers(parametres);

  const total = await prisma.tiers.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));

  const tiers = await prisma.tiers.findMany({
    where,
    orderBy,
    skip,
    take,
    include: { _count: { select: { contacts: true, sites: true, projets: true } } },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "tiers.creer");

  return (
    <>
      <EnTetePage
        titre="Clients et fournisseurs"
        description="Référentiel unique des tiers : clients, fournisseurs, partenaires et sous-traitants. Un tiers saisi ici alimente les devis, les commandes, les projets et les factures."
        actions={
          <>
            <BoutonExport entite="tiers" />
            {peutCreer && (
              <Link href="/tiers/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouveau tiers
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Raison sociale, code, NINEA, ville…" />
        <FiltreListe
          nom="nature"
          libelle="Nature"
          options={NATURES_TIERS.map((n) => ({ valeur: n, libelle: LIBELLE_NATURE_TIERS[n]! }))}
        />
        <FiltreListe
          nom="archives"
          libelle="État"
          options={[{ valeur: "1", libelle: "Archives uniquement" }]}
        />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="raisonSociale" libelle="Tiers" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Nature</CelluleTete>
              <CelluleTriable champ="ville" libelle="Localisation" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Contact</CelluleTete>
              <CelluleTete aligneADroite>Plafond credit</CelluleTete>
              <CelluleTete aligneADroite>Liens</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {tiers.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<Building2 className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun tiers ne correspond" : "Aucun tiers enregistre"}
                  description={
                    filtresActifs(parametres)
                      ? "Modifiez ou reinitialisez les filtres pour elargir la recherche."
                      : "Le referentiel des tiers est le point de depart : clients a facturer, fournisseurs a commander."
                  }
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/tiers/nouveau">
                        <Bouton taille="sm">Créer le premier tiers</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              tiers.map((t) => (
                <LigneTableau key={t.id} interactive>
                  <Cellule>
                    <Link href={`/tiers/${t.id}`} className="group block">
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                          {t.raisonSociale}
                        </span>
                        {t.sigle && (
                          <span className="text-[12px] text-[var(--texte-faible)]">({t.sigle})</span>
                        )}
                      </span>
                      <CodePiece className="mt-0.5">{t.code}</CodePiece>
                    </Link>
                  </Cellule>
                  <Cellule>
                    <span className="flex flex-wrap gap-1">
                      {listeDepuisTexte(t.natures).map((n) => (
                        <Badge key={n} ton={n === "CLIENT" ? "marque" : "neutre"}>
                          {LIBELLE_NATURE_TIERS[n] ?? n}
                        </Badge>
                      ))}
                    </span>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">
                    {[t.ville, t.region].filter(Boolean).join(", ") || "—"}
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">
                    {t.telephone ?? t.email ?? "—"}
                  </Cellule>
                  <Cellule aligneADroite className="text-[var(--texte-doux)]">
                    {t.plafondCredit ? formatMontant(t.plafondCredit) : "—"}
                  </Cellule>
                  <Cellule aligneADroite className="text-[12px] whitespace-nowrap text-[var(--texte-faible)]">
                    {t._count.contacts} contact{t._count.contacts > 1 ? "s" : ""} ·{" "}
                    {t._count.sites} site{t._count.sites > 1 ? "s" : ""} ·{" "}
                    {t._count.projets} projet{t._count.projets > 1 ? "s" : ""}
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination
          page={page}
          pages={pages}
          total={total}
          parametres={simples}
          libelleElement="tiers"
          libellePluriel="tiers"
        />
      </CadreTableau>
    </>
  );
}
