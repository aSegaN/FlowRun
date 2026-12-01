import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { TYPES_SITE, LIBELLE_TYPE_SITE } from "@/lib/validation";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteSites } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Sites" };
export const dynamic = "force-dynamic";

export default async function PageSites({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("site.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteSites(parametres);

  const [total, clients] = await Promise.all([
    prisma.site.count({ where }),
    prisma.tiers.findMany({
      where: { archiveLe: null, sites: { some: {} } },
      select: { id: true, raisonSociale: true },
      orderBy: { raisonSociale: "asc" },
    }),
  ]);

  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));

  const sites = await prisma.site.findMany({
    where,
    orderBy,
    skip,
    take,
    include: {
      client: { select: { raisonSociale: true } },
      _count: { select: { projetSites: true, equipements: true } },
    },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "site.creer");

  return (
    <>
      <EnTetePage
        titre="Sites"
        description="Lieux d'intervention : pylones, chantiers, centrales, dépôts. Un site se rattache a un client et se retrouve sur les projets, les ordres de travail et les PV de réception."
        actions={
          <>
            <BoutonExport entite="sites" />
            {peutCreer && (
              <Link href="/sites/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouveau site
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Nom, code, ville…" />
        <FiltreListe
          nom="type"
          libelle="Type"
          options={TYPES_SITE.map((t) => ({ valeur: t, libelle: LIBELLE_TYPE_SITE[t]! }))}
        />
        {clients.length > 0 && (
          <FiltreListe
            nom="client"
            libelle="Client"
            options={clients.map((c) => ({ valeur: c.id, libelle: c.raisonSociale }))}
          />
        )}
        <FiltreListe nom="archives" libelle="État" options={[{ valeur: "1", libelle: "Archives uniquement" }]} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="nom" libelle="Site" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Type</CelluleTete>
              <CelluleTete>Client</CelluleTete>
              <CelluleTriable champ="ville" libelle="Localisation" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete aligneADroite>Rattachements</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {sites.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide
                  icone={<MapPin className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun site ne correspond" : "Aucun site enregistre"}
                  description="Les sites structurent les interventions multisites et les réceptions."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/sites/nouveau">
                        <Bouton taille="sm">Créer le premier site</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              sites.map((s) => (
                <LigneTableau key={s.id} interactive>
                  <Cellule>
                    <Link href={`/sites/${s.id}`} className="group block">
                      <span className="block font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                        {s.nom}
                      </span>
                      <CodePiece className="mt-0.5">{s.code}</CodePiece>
                    </Link>
                  </Cellule>
                  <Cellule>
                    <Badge ton="neutre">{LIBELLE_TYPE_SITE[s.type] ?? s.type}</Badge>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{s.client?.raisonSociale ?? "—"}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">
                    {[s.ville, s.region].filter(Boolean).join(", ") || "—"}
                  </Cellule>
                  <Cellule aligneADroite className="text-[12px] whitespace-nowrap text-[var(--texte-faible)]">
                    {s._count.projetSites} projet{s._count.projetSites > 1 ? "s" : ""} ·{" "}
                    {s._count.equipements} equipement{s._count.equipements > 1 ? "s" : ""}
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="site" />
      </CadreTableau>
    </>
  );
}
