import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { FAMILLES, LIBELLE_FAMILLE, STATUTS_PROJET, LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { formatDate, formatMontant } from "@/lib/utils";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteProjets } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Projets" };
export const dynamic = "force-dynamic";

export default async function PageProjets({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("projet.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteProjets(parametres);

  const [total, clients, agregat] = await Promise.all([
    prisma.projet.count({ where }),
    prisma.tiers.findMany({
      where: { archiveLe: null, projets: { some: {} } },
      select: { id: true, raisonSociale: true },
      orderBy: { raisonSociale: "asc" },
    }),
    prisma.projet.aggregate({ where, _sum: { budgetVente: true, budgetCout: true } }),
  ]);

  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const projets = await prisma.projet.findMany({
    where,
    orderBy,
    skip,
    take,
    include: {
      client: { select: { raisonSociale: true } },
      _count: { select: { sites: true } },
    },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "projet.creer");
  const produit = agregat._sum.budgetVente ?? 0;
  const couts = agregat._sum.budgetCout ?? 0;
  const maintenant = new Date();

  return (
    <>
      <EnTetePage
        titre="Projets"
        description="Dossiers d'exécution multisites. Chaque projet porte son budget, ses sites, son avancement et, en phase 3, ses ordres de travail et PV de réception."
        actions={
          <>
            <BoutonExport entite="projets" />
            {peutCreer && (
              <Link href="/projets/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouveau projet
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      {total > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TuileIndicateur libelle="Projets affiches" valeur={total} icone="FolderKanban" />
          <TuileIndicateur
            libelle="Produit attendu"
            valeur={formatMontant(produit, false)}
            unite="F CFA"
            icone="TrendingUp"
            ton="marque"
          />
          <TuileIndicateur
            libelle="Coûts prévus"
            valeur={formatMontant(couts, false)}
            unite="F CFA"
            icone="Receipt"
          />
          <TuileIndicateur
            libelle="Marge prévisionnelle"
            valeur={formatMontant(produit - couts, false)}
            unite="F CFA"
            precision={produit > 0 ? `${Math.round(((produit - couts) / produit) * 100)} % du produit` : undefined}
            icone="Percent"
            ton={produit - couts >= 0 ? "succes" : "danger"}
          />
        </div>
      )}

      <BarreFiltres>
        <ChampRecherche placeholder="Nom, code, objet…" />
        <FiltreListe
          nom="statut"
          libelle="Statut"
          options={STATUTS_PROJET.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_PROJET[s]! }))}
        />
        <FiltreListe
          nom="famille"
          libelle="Metier"
          options={FAMILLES.map((f) => ({ valeur: f, libelle: LIBELLE_FAMILLE[f]! }))}
        />
        {clients.length > 0 && (
          <FiltreListe
            nom="client"
            libelle="Client"
            options={clients.map((c) => ({ valeur: c.id, libelle: c.raisonSociale }))}
          />
        )}
        <FiltreListe nom="archives" libelle="Archive" options={[{ valeur: "1", libelle: "Archives uniquement" }]} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="nom" libelle="Projet" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Client</CelluleTete>
              <CelluleTete>Statut</CelluleTete>
              <CelluleTriable champ="avancement" libelle="Avancement" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="dateFinPrevue" libelle="Fin prévue" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="budgetVente" libelle="Produit HT" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              <CelluleTete aligneADroite>Marge prev.</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {projets.length === 0 ? (
              <LigneVide colonnes={7}>
                <EtatVide
                  icone={<FolderKanban className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun projet ne correspond" : "Aucun projet"}
                  description="Un projet regroupe les sites, le budget et l'avancement d'une affaire."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/projets/nouveau">
                        <Bouton taille="sm">Créer le premier projet</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              projets.map((p) => {
                const marge = p.budgetVente - p.budgetCout;
                const enRetard =
                  p.dateFinPrevue !== null &&
                  p.dateFinPrevue < maintenant &&
                  !["LIVRE", "CLOTURE", "ANNULE"].includes(p.statut);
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
                            {p._count.sites} site{p._count.sites > 1 ? "s" : ""} · {LIBELLE_FAMILLE[p.famille]}
                          </span>
                        </span>
                      </Link>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{p.client?.raisonSociale ?? "—"}</Cellule>
                    <Cellule>
                      <BadgeStatut statut={p.statut} libelle={LIBELLE_STATUT_PROJET[p.statut]} />
                    </Cellule>
                    <Cellule>
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--surface-douce)]">
                          <span
                            className="block h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${Math.max(p.avancement, 2)}%` }}
                          />
                        </span>
                        <span className="tabulaire text-[12px] text-[var(--texte-doux)]">{p.avancement} %</span>
                      </span>
                    </Cellule>
                    <Cellule>
                      <span className={enRetard ? "text-[var(--danger-texte)]" : "text-[var(--texte-doux)]"}>
                        {formatDate(p.dateFinPrevue)}
                      </span>
                    </Cellule>
                    <Cellule aligneADroite className="font-medium">
                      {formatMontant(p.budgetVente, false)}
                    </Cellule>
                    <Cellule aligneADroite>
                      <span className={marge >= 0 ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]"}>
                        {formatMontant(marge, false)}
                      </span>
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="projet" />
      </CadreTableau>
    </>
  );
}
