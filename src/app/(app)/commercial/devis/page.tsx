import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_TYPE_PIECE, LIBELLE_STATUT_VENTE, STATUTS_DEVIS } from "@/lib/ventes";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteDevis } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Devis et proformas" };
export const dynamic = "force-dynamic";

export default async function PageDevis({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("devis.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteDevis(parametres);

  const [total, clients, enCours, acceptes] = await Promise.all([
    prisma.pieceVente.count({ where }),
    prisma.tiers.findMany({
      where: { archiveLe: null, pieces: { some: { type: { in: ["DEVIS", "PROFORMA"] } } } },
      select: { id: true, raisonSociale: true },
      orderBy: { raisonSociale: "asc" },
    }),
    prisma.pieceVente.aggregate({
      where: { type: { in: ["DEVIS", "PROFORMA"] }, statut: { in: ["ENVOYE", "BROUILLON"] } },
      _sum: { totalTTC: true },
      _count: true,
    }),
    prisma.pieceVente.aggregate({
      where: { type: { in: ["DEVIS", "PROFORMA"] }, statut: "ACCEPTE" },
      _sum: { totalTTC: true },
      _count: true,
    }),
  ]);

  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const devis = await prisma.pieceVente.findMany({
    where,
    orderBy,
    skip,
    take,
    include: { client: { select: { raisonSociale: true } } },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "devis.creer");

  return (
    <>
      <EnTetePage
        titre="Devis et proformas"
        description="Offres commerciales. Un devis accepté se transforme en commande, puis en facture — sans ressaisie."
        fil={[{ libelle: "Commercial" }, { libelle: "Devis" }]}
        actions={
          <>
            <BoutonExport entite="devis" />
            {peutCreer && (
              <Link href="/commercial/devis/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouveau devis
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Devis affichés" valeur={total} icone="FileText" />
        <TuileIndicateur
          libelle="En attente de réponse"
          valeur={enCours._count}
          precision={formatMontant(enCours._sum.totalTTC ?? 0)}
          icone="Clock"
          ton="attention"
        />
        <TuileIndicateur
          libelle="Acceptés à traiter"
          valeur={acceptes._count}
          precision={formatMontant(acceptes._sum.totalTTC ?? 0)}
          icone="CircleCheck"
          ton="succes"
        />
      </div>

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, objet, client…" />
        <FiltreListe
          nom="statut"
          libelle="Statut"
          options={STATUTS_DEVIS.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_VENTE[s]! }))}
        />
        {clients.length > 0 && (
          <FiltreListe
            nom="client"
            libelle="Client"
            options={clients.map((c) => ({ valeur: c.id, libelle: c.raisonSociale }))}
          />
        )}
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Pièce" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Client</CelluleTete>
              <CelluleTriable champ="date" libelle="Date" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Validité</CelluleTete>
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="totalTTC" libelle="Total TTC" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {devis.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<FileText className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun devis ne correspond" : "Aucun devis"}
                  description="Créez un devis en sélectionnant un client et des prestations du catalogue."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/commercial/devis/nouveau">
                        <Bouton taille="sm">Créer le premier devis</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              devis.map((d) => {
                const expire =
                  d.dateValidite !== null && d.dateValidite < new Date() && ["BROUILLON", "ENVOYE"].includes(d.statut);
                return (
                  <LigneTableau key={d.id} interactive>
                    <Cellule>
                      <Link href={`/commercial/devis/${d.id}`} className="group block">
                        <span className="flex items-center gap-2">
                          <CodePiece>{d.numero}</CodePiece>
                          {d.type === "PROFORMA" && <Badge ton="neutre">Proforma</Badge>}
                        </span>
                        {d.objet && (
                          <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)] group-hover:text-[var(--accent)]">
                            {d.objet}
                          </span>
                        )}
                      </Link>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{d.client.raisonSociale}</Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{formatDate(d.date)}</Cellule>
                    <Cellule>
                      <span className={expire ? "text-[var(--danger-texte)]" : "text-[var(--texte-doux)]"}>
                        {formatDate(d.dateValidite)}
                        {expire && " · expiré"}
                      </span>
                    </Cellule>
                    <Cellule>
                      <BadgeStatut statut={d.statut} libelle={LIBELLE_STATUT_VENTE[d.statut]} />
                    </Cellule>
                    <Cellule aligneADroite className="font-medium">
                      {formatMontant(d.totalTTC, false)}
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="devis" libellePluriel="devis" />
      </CadreTableau>
    </>
  );
}
