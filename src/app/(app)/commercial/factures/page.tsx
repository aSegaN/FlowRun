import type { Metadata } from "next";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_STATUT_VENTE, STATUTS_FACTURE, joursDeRetard } from "@/lib/ventes";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteFacturesVente } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Factures clients" };
export const dynamic = "force-dynamic";

export default async function PageFactures({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  await exigerPermission("facture.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteFacturesVente(parametres);
  const typeFiltre = { in: ["FACTURE", "FACTURE_ACOMPTE"] };

  const total = await prisma.pieceVente.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));

  const factures = await prisma.pieceVente.findMany({
    where,
    orderBy,
    skip,
    take,
    include: { client: { select: { raisonSociale: true } } },
  });

  // Reste à payer calculé en deux requêtes groupées (pas de N+1).
  const ids = factures.map((f) => f.id);
  const [encaissements, avoirs] = await Promise.all([
    ids.length
      ? prisma.mouvement.groupBy({
          by: ["pieceVenteId"],
          where: { pieceVenteId: { in: ids }, sens: "ENTREE", annuleLe: null },
          _sum: { montant: true },
        })
      : [],
    ids.length
      ? prisma.pieceVente.groupBy({
          by: ["pieceSourceId"],
          where: { pieceSourceId: { in: ids }, type: "AVOIR", statut: { not: "ANNULE" } },
          _sum: { totalTTC: true },
        })
      : [],
  ]);
  const regleParId = new Map<string, number>();
  for (const e of encaissements) if (e.pieceVenteId) regleParId.set(e.pieceVenteId, e._sum.montant ?? 0);
  for (const a of avoirs) if (a.pieceSourceId) {
    regleParId.set(a.pieceSourceId, (regleParId.get(a.pieceSourceId) ?? 0) + (a._sum.totalTTC ?? 0));
  }

  // Indicateurs globaux (toutes factures, pas seulement la page).
  const [caEmis, impayesAgg] = await Promise.all([
    prisma.pieceVente.aggregate({ where: { type: typeFiltre, statut: { not: "ANNULEE" } }, _sum: { totalTTC: true } }),
    prisma.pieceVente.aggregate({
      where: { type: typeFiltre, statut: { in: ["EMISE", "PARTIELLE", "EN_RETARD"] } },
      _sum: { totalTTC: true },
      _count: true,
    }),
  ]);

  const simples = parametresSimples(parametres);
  const maintenant = new Date();

  return (
    <>
      <EnTetePage
        titre="Factures clients"
        actions={<BoutonExport entite="factures-vente" />}
        description="Factures émises et leur règlement. Le reste à payer se calcule à partir des encaissements et des avoirs — jamais saisi à la main."
        fil={[{ libelle: "Commercial" }, { libelle: "Factures" }]}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur
          libelle="Facturé (hors annulé)"
          valeur={formatMontant(caEmis._sum.totalTTC ?? 0, false)}
          unite="F CFA"
          icone="Receipt"
          ton="marque"
        />
        <TuileIndicateur
          libelle="Factures impayées"
          valeur={impayesAgg._count}
          precision={`${formatMontant(impayesAgg._sum.totalTTC ?? 0)} émis`}
          icone="Clock"
          ton="attention"
        />
      </div>

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, objet, client…" />
        <FiltreListe
          nom="statut"
          libelle="Statut"
          options={STATUTS_FACTURE.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_VENTE[s]! }))}
        />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Facture" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Client</CelluleTete>
              <CelluleTriable champ="dateEcheance" libelle="Échéance" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="totalTTC" libelle="Total TTC" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              <CelluleTete aligneADroite>Reste dû</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {factures.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<Receipt className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucune facture ne correspond" : "Aucune facture"}
                  description="Les factures sont émises depuis les commandes ou les devis acceptés."
                />
              </LigneVide>
            ) : (
              factures.map((f) => {
                const regle = regleParId.get(f.id) ?? 0;
                const reste = f.totalTTC - regle;
                const retard = joursDeRetard(f.dateEcheance, reste, maintenant);
                return (
                  <LigneTableau key={f.id} interactive>
                    <Cellule>
                      <Link href={`/commercial/factures/${f.id}`} className="group block">
                        <span className="flex items-center gap-2">
                          <CodePiece>{f.numero}</CodePiece>
                          {f.type === "FACTURE_ACOMPTE" && <Badge ton="neutre">Acompte</Badge>}
                        </span>
                      </Link>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{f.client.raisonSociale}</Cellule>
                    <Cellule>
                      <span className={retard > 0 ? "text-[var(--danger-texte)]" : "text-[var(--texte-doux)]"}>
                        {formatDate(f.dateEcheance)}
                        {retard > 0 && ` · ${retard} j`}
                      </span>
                    </Cellule>
                    <Cellule>
                      <BadgeStatut statut={f.statut} libelle={LIBELLE_STATUT_VENTE[f.statut]} />
                    </Cellule>
                    <Cellule aligneADroite className="font-medium">
                      {formatMontant(f.totalTTC, false)}
                    </Cellule>
                    <Cellule aligneADroite>
                      <span className={reste > 0 ? "text-[var(--danger-texte)]" : "text-[var(--succes-texte)]"}>
                        {reste > 0 ? formatMontant(reste, false) : "Soldée"}
                      </span>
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
