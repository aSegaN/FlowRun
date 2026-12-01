import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_STATUT_ACHAT, STATUTS_FACTURE_F } from "@/lib/achats";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteFacturesAchat } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BoutonExport } from "@/components/bouton-export";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import { OngletsAchats } from "../onglets";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Factures fournisseurs" };
export const dynamic = "force-dynamic";

export default async function PageFacturesF({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("facture_fournisseur.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteFacturesAchat(parametres);

  const total = await prisma.pieceAchat.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const factures = await prisma.pieceAchat.findMany({
    where, orderBy, skip, take,
    include: { fournisseur: { select: { raisonSociale: true } } },
  });

  // Reste à payer groupé (pas de N+1).
  const ids = factures.map((f) => f.id);
  const paiements = ids.length
    ? await prisma.mouvement.groupBy({ by: ["pieceAchatId"], where: { pieceAchatId: { in: ids }, sens: "SORTIE", annuleLe: null }, _sum: { montant: true } })
    : [];
  const payeParId = new Map<string, number>();
  for (const p of paiements) if (p.pieceAchatId) payeParId.set(p.pieceAchatId, p._sum.montant ?? 0);

  const aPayer = await prisma.pieceAchat.aggregate({
    where: { type: "FACTURE_FOURNISSEUR", statut: { in: ["A_PAYER", "PARTIELLE"] } },
    _sum: { totalTTC: true }, _count: true,
  });

  const simples = parametresSimples(parametres);
  const maintenant = new Date();

  return (
    <>
      <EnTetePage titre="Achats" description="Factures reçues des fournisseurs. Le reste à payer se calcule depuis les paiements en trésorerie." fil={[{ libelle: "Achats" }, { libelle: "Factures" }]} actions={<BoutonExport entite="factures-achat" />} />
      <OngletsAchats actif="factures" session={session} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="À payer" valeur={aPayer._count} precision={formatMontant(aPayer._sum.totalTTC ?? 0)} icone="Banknote" ton="attention" />
      </div>

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, référence, fournisseur…" />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_FACTURE_F.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_ACHAT[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Facture" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Fournisseur</CelluleTete>
              <CelluleTriable champ="dateEcheance" libelle="Échéance" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="totalTTC" libelle="Total TTC" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              <CelluleTete aligneADroite>Reste dû</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {factures.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide icone={<FileText className="size-5" />} titre={filtresActifs(parametres) ? "Aucune facture ne correspond" : "Aucune facture fournisseur"} description="Les factures sont enregistrées depuis les commandes fournisseurs." />
              </LigneVide>
            ) : (
              factures.map((f) => {
                const reste = f.totalTTC - (payeParId.get(f.id) ?? 0);
                const retard = f.dateEcheance && f.dateEcheance < maintenant && reste > 0;
                return (
                  <LigneTableau key={f.id} interactive>
                    <Cellule>
                      <Link href={`/achats/factures/${f.id}`} className="group block">
                        <CodePiece>{f.numero}</CodePiece>
                        {f.reference && <span className="mt-0.5 block text-[12px] text-[var(--texte-faible)]">réf. {f.reference}</span>}
                      </Link>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{f.fournisseur?.raisonSociale ?? "—"}</Cellule>
                    <Cellule><span className={retard ? "text-[var(--danger-texte)]" : "text-[var(--texte-doux)]"}>{formatDate(f.dateEcheance)}</span></Cellule>
                    <Cellule><BadgeStatut statut={f.statut} libelle={LIBELLE_STATUT_ACHAT[f.statut]} /></Cellule>
                    <Cellule aligneADroite className="font-medium">{formatMontant(f.totalTTC, false)}</Cellule>
                    <Cellule aligneADroite>
                      <span className={reste > 0 ? "text-[var(--danger-texte)]" : "text-[var(--succes-texte)]"}>{reste > 0 ? formatMontant(reste, false) : "Soldée"}</span>
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="facture" />
      </CadreTableau>
    </>
  );
}
