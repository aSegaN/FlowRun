import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ArchiveRestore, FolderOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut, filtreDocumentsAutorises } from "@/lib/autorisation";
import {
  CATEGORIES_DOCUMENT, LIBELLE_CATEGORIE_DOCUMENT,
  NIVEAUX_CONFIDENTIALITE, LIBELLE_CONFIDENTIALITE,
} from "@/lib/validation";
import { formatDate } from "@/lib/utils";
import { formatOctets } from "@/lib/stockage";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteDocuments } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, type TonBadge } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";
import { PanneauTeleversement } from "./televersement";
import { archiverDocument } from "./actions";

export const metadata: Metadata = { title: "Documents" };
export const dynamic = "force-dynamic";

const TON_CONFIDENTIALITE: Record<string, TonBadge> = {
  C0: "neutre",
  C1: "info",
  C2: "attention",
  C3: "danger",
};

export default async function PageDocuments({
  searchParams,
}: {
  searchParams: Promise<ParametresListe>;
}) {
  const session = await exigerPermission("document.lire");
  const parametres = await searchParams;

  const { where: whereBase, orderBy, champ, sens } = requeteDocuments(parametres);
  // CA-03 : cloisonnement serveur (C3 / dossiers RH) appliqué à la liste ET au
  // compteur de pagination, pas seulement à la consultation unitaire.
  const where = { AND: [whereBase, filtreDocumentsAutorises(session)] };

  const total = await prisma.document.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));

  const [documents, tiers, sites, projets, collaborateurs] = await Promise.all([
    prisma.document.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        tiers: { select: { id: true, raisonSociale: true } },
        site: { select: { id: true, nom: true } },
        projet: { select: { id: true, nom: true } },
        collaborateur: { select: { id: true, nom: true, prenom: true } },
      },
    }),
    peut(session, "tiers.lire")
      ? prisma.tiers.findMany({
          where: { archiveLe: null },
          select: { id: true, raisonSociale: true, code: true },
          orderBy: { raisonSociale: "asc" },
        })
      : Promise.resolve([]),
    peut(session, "site.lire")
      ? prisma.site.findMany({
          where: { archiveLe: null },
          select: { id: true, nom: true, code: true },
          orderBy: { nom: "asc" },
        })
      : Promise.resolve([]),
    peut(session, "projet.lire")
      ? prisma.projet.findMany({
          where: { archiveLe: null },
          select: { id: true, nom: true, code: true },
          orderBy: { creeLe: "desc" },
        })
      : Promise.resolve([]),
    peut(session, "collaborateur.lire")
      ? prisma.collaborateur.findMany({
          where: { archiveLe: null },
          select: { id: true, nom: true, prenom: true, matricule: true },
          orderBy: { nom: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "document.creer");
  const peutArchiver = peut(session, "document.annuler");

  return (
    <>
      <EnTetePage
        titre="Documents"
        actions={<BoutonExport entite="documents" />}
        description="Gestion documentaire centralisee. Chaque pièce porte un niveau de confidentialite selon la charte FLOW NRG, et n'est servie qu'après vérification des droits."
        fil={[{ libelle: "Documents" }]}
      />

      {peutCreer && (
        <PanneauTeleversement
          tiers={tiers.map((t) => ({ id: t.id, libelle: `${t.raisonSociale} (${t.code})` }))}
          sites={sites.map((s) => ({ id: s.id, libelle: `${s.nom} (${s.code})` }))}
          projets={projets.map((p) => ({ id: p.id, libelle: `${p.nom} (${p.code})` }))}
          collaborateurs={collaborateurs.map((c) => ({
            id: c.id,
            libelle: `${c.prenom} ${c.nom} (${c.matricule})`,
          }))}
        />
      )}

      <BarreFiltres>
        <ChampRecherche placeholder="Nom, description…" />
        <FiltreListe
          nom="categorie"
          libelle="Catégorie"
          options={CATEGORIES_DOCUMENT.map((c) => ({ valeur: c, libelle: LIBELLE_CATEGORIE_DOCUMENT[c]! }))}
        />
        <FiltreListe
          nom="confidentialite"
          libelle="Niveau"
          options={NIVEAUX_CONFIDENTIALITE.map((n) => ({ valeur: n, libelle: LIBELLE_CONFIDENTIALITE[n]! }))}
        />
        <FiltreListe nom="archives" libelle="État" options={[{ valeur: "1", libelle: "Archives uniquement" }]} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="nom" libelle="Document" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="categorie" libelle="Catégorie" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Niveau</CelluleTete>
              <CelluleTete>Rattachement</CelluleTete>
              <CelluleTriable champ="creeLe" libelle="Ajoute le" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="tailleOctets" libelle="Taille" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              {peutArchiver && <CelluleTete aligneADroite>Action</CelluleTete>}
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {documents.length === 0 ? (
              <LigneVide colonnes={peutArchiver ? 7 : 6}>
                <EtatVide
                  icone={<FolderOpen className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun document ne correspond" : "Aucun document"}
                  description="Contrats, attestations, PV, photos de chantier et procédures qualité, au même endroit."
                />
              </LigneVide>
            ) : (
              documents.map((d) => {
                const rattachement = d.tiers
                  ? { libelle: d.tiers.raisonSociale, href: `/tiers/${d.tiers.id}` }
                  : d.site
                    ? { libelle: d.site.nom, href: `/sites/${d.site.id}` }
                    : d.projet
                      ? { libelle: d.projet.nom, href: `/projets/${d.projet.id}` }
                      : d.collaborateur
                        ? {
                            libelle: `${d.collaborateur.prenom} ${d.collaborateur.nom}`,
                            href: `/collaborateurs/${d.collaborateur.id}`,
                          }
                        : null;
                return (
                  <LigneTableau key={d.id} interactive>
                    <Cellule>
                      <a
                        href={`/api/documents/${d.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block font-medium text-[var(--texte)] hover:text-[var(--accent)]"
                      >
                        {d.nom}
                      </a>
                      {d.description && (
                        <span className="mt-0.5 block max-w-md truncate text-[12px] text-[var(--texte-faible)]">
                          {d.description}
                        </span>
                      )}
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">
                      {LIBELLE_CATEGORIE_DOCUMENT[d.categorie] ?? d.categorie}
                    </Cellule>
                    <Cellule>
                      <Badge ton={TON_CONFIDENTIALITE[d.confidentialite] ?? "neutre"}>
                        {d.confidentialite}
                      </Badge>
                    </Cellule>
                    <Cellule>
                      {rattachement ? (
                        <Link
                          href={rattachement.href}
                          className="text-[13px] text-[var(--accent)] hover:underline"
                        >
                          {rattachement.libelle}
                        </Link>
                      ) : (
                        <span className="text-[12px] text-[var(--texte-faible)]">Non rattache</span>
                      )}
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">
                      {formatDate(d.creeLe)}
                      {d.televersePar && (
                        <span className="block text-[11.5px] text-[var(--texte-faible)]">
                          {d.televersePar}
                        </span>
                      )}
                    </Cellule>
                    <Cellule aligneADroite className="text-[var(--texte-doux)]">
                      {formatOctets(d.tailleOctets)}
                    </Cellule>
                    {peutArchiver && (
                      <Cellule aligneADroite>
                        <form action={archiverDocument.bind(null, d.id)}>
                          <Bouton
                            type="submit"
                            variante="fantome"
                            taille="icone"
                            aria-label={d.archiveLe ? "Restaurer" : "Archiver"}
                            title={d.archiveLe ? "Restaurer" : "Archiver"}
                          >
                            {d.archiveLe ? (
                              <ArchiveRestore className="size-4" />
                            ) : (
                              <Archive className="size-4" />
                            )}
                          </Bouton>
                        </form>
                      </Cellule>
                    )}
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="document" />
      </CadreTableau>
    </>
  );
}
