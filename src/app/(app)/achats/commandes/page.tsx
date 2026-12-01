import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_STATUT_ACHAT, STATUTS_COMMANDE_F } from "@/lib/achats";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteCommandesAchat } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { BadgeStatut } from "@/components/ui/badge";
import { BoutonExport } from "@/components/bouton-export";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import { OngletsAchats } from "../onglets";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Commandes fournisseurs" };
export const dynamic = "force-dynamic";

export default async function PageCommandesF({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("commande_fournisseur.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteCommandesAchat(parametres);

  const total = await prisma.pieceAchat.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const commandes = await prisma.pieceAchat.findMany({
    where, orderBy, skip, take,
    include: { fournisseur: { select: { raisonSociale: true } } },
  });

  const simples = parametresSimples(parametres);

  return (
    <>
      <EnTetePage titre="Achats" description="Commandes passées aux fournisseurs. À réceptionner puis facturer." fil={[{ libelle: "Achats" }, { libelle: "Commandes" }]} actions={<BoutonExport entite="commandes-achat" />} />
      <OngletsAchats actif="commandes" session={session} />

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, objet, fournisseur…" />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_COMMANDE_F.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_ACHAT[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Commande" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Fournisseur</CelluleTete>
              <CelluleTriable champ="date" libelle="Date" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="totalTTC" libelle="Montant" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {commandes.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide icone={<ShoppingCart className="size-5" />} titre={filtresActifs(parametres) ? "Aucune commande ne correspond" : "Aucune commande fournisseur"} description="Les commandes naissent de la transformation d'une demande approuvée." />
              </LigneVide>
            ) : (
              commandes.map((c) => (
                <LigneTableau key={c.id} interactive>
                  <Cellule>
                    <Link href={`/achats/commandes/${c.id}`} className="group block">
                      <CodePiece>{c.numero}</CodePiece>
                      {c.objet && <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)] group-hover:text-[var(--accent)]">{c.objet}</span>}
                    </Link>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{c.fournisseur?.raisonSociale ?? "—"}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(c.date)}</Cellule>
                  <Cellule><BadgeStatut statut={c.statut} libelle={LIBELLE_STATUT_ACHAT[c.statut]} /></Cellule>
                  <Cellule aligneADroite className="font-medium">{formatMontant(c.totalTTC, false)}</Cellule>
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
