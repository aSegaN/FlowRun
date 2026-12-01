import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_STATUT_VENTE, STATUTS_COMMANDE } from "@/lib/ventes";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteCommandesVente } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { BoutonExport } from "@/components/bouton-export";
import { BadgeStatut } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Commandes clients" };
export const dynamic = "force-dynamic";

export default async function PageCommandes({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  await exigerPermission("commande_client.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteCommandesVente(parametres);

  const total = await prisma.pieceVente.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const commandes = await prisma.pieceVente.findMany({
    where,
    orderBy,
    skip,
    take,
    include: {
      client: { select: { raisonSociale: true } },
      pieceSource: { select: { numero: true } },
      _count: { select: { piecesFilles: true } },
    },
  });

  const simples = parametresSimples(parametres);

  return (
    <>
      <EnTetePage
        titre="Commandes clients"
        description="Commandes confirmées, issues des devis acceptés. À facturer, totalement ou par acomptes."
        fil={[{ libelle: "Commercial" }, { libelle: "Commandes" }]}
        actions={<BoutonExport entite="commandes-vente" />}
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, objet, client…" />
        <FiltreListe
          nom="statut"
          libelle="Statut"
          options={STATUTS_COMMANDE.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_VENTE[s]! }))}
        />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Commande" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Client</CelluleTete>
              <CelluleTete>Origine</CelluleTete>
              <CelluleTriable champ="date" libelle="Date" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="totalTTC" libelle="Total TTC" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {commandes.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<ClipboardList className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucune commande ne correspond" : "Aucune commande"}
                  description="Les commandes naissent de la transformation d'un devis accepté."
                />
              </LigneVide>
            ) : (
              commandes.map((c) => (
                <LigneTableau key={c.id} interactive>
                  <Cellule>
                    <Link href={`/commercial/commandes/${c.id}`} className="group block">
                      <CodePiece>{c.numero}</CodePiece>
                      {c.objet && (
                        <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)] group-hover:text-[var(--accent)]">
                          {c.objet}
                        </span>
                      )}
                    </Link>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{c.client.raisonSociale}</Cellule>
                  <Cellule className="text-[12.5px] text-[var(--texte-faible)]">
                    {c.pieceSource?.numero ?? "—"}
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(c.date)}</Cellule>
                  <Cellule>
                    <BadgeStatut statut={c.statut} libelle={LIBELLE_STATUT_VENTE[c.statut]} />
                  </Cellule>
                  <Cellule aligneADroite className="font-medium">
                    {formatMontant(c.totalTTC, false)}
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="commande" />
      </CadreTableau>
    </>
  );
}
