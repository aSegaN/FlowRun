import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_STATUT_ACHAT, STATUTS_DEMANDE } from "@/lib/achats";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteDemandesAchat } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import { OngletsAchats } from "../onglets";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";
import { ActionsDemande } from "./actions-ligne";

export const metadata: Metadata = { title: "Demandes d'achat" };
export const dynamic = "force-dynamic";

export default async function PageDemandes({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("demande_achat.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteDemandesAchat(parametres);

  const [total, aApprouver] = await Promise.all([
    prisma.pieceAchat.count({ where }),
    prisma.pieceAchat.aggregate({ where: { type: "DEMANDE_ACHAT", statut: "SOUMISE" }, _sum: { totalTTC: true }, _count: true }),
  ]);
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const demandes = await prisma.pieceAchat.findMany({
    where, orderBy, skip, take,
    include: { fournisseur: { select: { raisonSociale: true } }, projet: { select: { nom: true } } },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "demande_achat.creer");
  const peutValider = peut(session, "demande_achat.valider");

  return (
    <>
      <EnTetePage
        titre="Achats"
        description="Circuit d'approvisionnement : demande → approbation → commande fournisseur → réception → facture → paiement."
        fil={[{ libelle: "Achats" }, { libelle: "Demandes" }]}
        actions={
          <>
            <BoutonExport entite="demandes-achat" />
            {peutCreer && (
              <Link href="/achats/demandes/nouvelle">
                <Bouton><Plus className="size-4" aria-hidden />Nouvelle demande</Bouton>
              </Link>
            )}
          </>
        }
      />

      <OngletsAchats actif="demandes" session={session} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Demandes" valeur={total} icone="ClipboardList" />
        <TuileIndicateur libelle="À approuver" valeur={aApprouver._count} precision={formatMontant(aApprouver._sum.totalTTC ?? 0)} icone="ClipboardCheck" ton="attention" />
      </div>

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, objet…" />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_DEMANDE.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_ACHAT[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Demande" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Fournisseur</CelluleTete>
              <CelluleTriable champ="date" libelle="Date" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="totalTTC" libelle="Montant" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              <CelluleTete aligneADroite>Action</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {demandes.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<ClipboardList className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucune demande ne correspond" : "Aucune demande d'achat"}
                  description="Exprimez un besoin d'achat : il part en approbation avant de devenir une commande."
                  action={peutCreer && !filtresActifs(parametres) ? (
                    <Link href="/achats/demandes/nouvelle"><Bouton taille="sm">Créer la première demande</Bouton></Link>
                  ) : undefined}
                />
              </LigneVide>
            ) : (
              demandes.map((d) => (
                <LigneTableau key={d.id} interactive>
                  <Cellule>
                    <Link href={`/achats/demandes/${d.id}`} className="group block">
                      <CodePiece>{d.numero}</CodePiece>
                      <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)] group-hover:text-[var(--accent)]">
                        {d.objet}{d.projet ? ` · ${d.projet.nom}` : ""}
                      </span>
                    </Link>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{d.fournisseur?.raisonSociale ?? "À déterminer"}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(d.date)}</Cellule>
                  <Cellule><BadgeStatut statut={d.statut} libelle={LIBELLE_STATUT_ACHAT[d.statut]} /></Cellule>
                  <Cellule aligneADroite className="font-medium">{formatMontant(d.totalTTC, false)}</Cellule>
                  <Cellule aligneADroite>
                    <ActionsDemande id={d.id} statut={d.statut} peutValider={peutValider} />
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="demande" />
      </CadreTableau>
    </>
  );
}
