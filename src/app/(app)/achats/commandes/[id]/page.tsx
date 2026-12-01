import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_STATUT_ACHAT, LIBELLE_TYPE_ACHAT, peutReceptionner, peutFacturerAchat } from "@/lib/achats";
import { formatDate, formatMontant } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { BadgeStatut } from "@/components/ui/badge";
import { PieceLignes } from "@/components/piece-lignes";
import { Historique } from "@/components/historique";
import { ActionsCommandeF } from "./actions-commande";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const c = await prisma.pieceAchat.findUnique({ where: { id }, select: { numero: true } });
  return { title: c?.numero ?? "Commande fournisseur" };
}

export default async function PageCommandeFDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("commande_fournisseur.lire");
  const { id } = await params;

  const [commande, societe] = await Promise.all([
    prisma.pieceAchat.findUnique({
      where: { id },
      include: {
        fournisseur: { select: { id: true, raisonSociale: true } },
        projet: { select: { id: true, nom: true } },
        lignes: { orderBy: { ordre: "asc" } },
        pieceSource: { select: { id: true, numero: true } },
        piecesFilles: { select: { id: true, numero: true, statut: true, totalTTC: true } },
      },
    }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);
  if (!commande || commande.type !== "COMMANDE_FOURNISSEUR") notFound();

  const lignes = commande.lignes.map((l) => ({ ...l, remisePct: 0 }));
  const echeanceDefaut = new Date(Date.now() + (societe?.delaiPaiementJours ?? 30) * 86400000).toISOString().slice(0, 10);
  const peutAgir =
    (peutReceptionner(commande.type, commande.statut) && peut(session, "commande_fournisseur.valider")) ||
    (peutFacturerAchat(commande.type, commande.statut) && peut(session, "facture_fournisseur.creer")) ||
    (commande.statut === "ENVOYEE" && peut(session, "commande_fournisseur.modifier"));

  return (
    <>
      <EnTetePage
        titre={`Commande fournisseur ${commande.numero}`}
        description={commande.fournisseur ? (
          <Link href={`/tiers/${commande.fournisseur.id}`} className="text-[var(--accent)] hover:underline">{commande.fournisseur.raisonSociale}</Link>
        ) : undefined}
        badge={<BadgeStatut statut={commande.statut} libelle={LIBELLE_STATUT_ACHAT[commande.statut]} />}
        fil={[{ libelle: "Achats" }, { libelle: "Commandes", href: "/achats/commandes" }, { libelle: commande.numero }]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {peutAgir && (
            <Carte>
              <EnTeteCarte titre="Suivi" description="Confirmation, réception, puis enregistrement de la facture du fournisseur." />
              <CorpsCarte>
                <ActionsCommandeF
                  id={commande.id}
                  statut={commande.statut}
                  peutRecevoir={peut(session, "commande_fournisseur.valider") || peut(session, "commande_fournisseur.modifier")}
                  peutFacturer={peut(session, "facture_fournisseur.creer")}
                  echeanceDefaut={echeanceDefaut}
                />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre={commande.objet ?? "Détail"} />
            <PieceLignes lignes={lignes} piece={{ ...commande, totalRemise: 0 }} />
          </Carte>

          {commande.piecesFilles.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Factures fournisseur" />
              <ul className="divide-y divide-[var(--bordure)]">
                {commande.piecesFilles.map((f) => (
                  <li key={f.id}>
                    <Link href={`/achats/factures/${f.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]">
                      <CodePiece>{f.numero}</CodePiece>
                      <span className="flex items-center gap-3">
                        <span className="tabulaire text-[13px] text-[var(--texte-doux)]">{formatMontant(f.totalTTC, false)}</span>
                        <BadgeStatut statut={f.statut} libelle={LIBELLE_STATUT_ACHAT[f.statut]} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Carte>
          )}
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Informations" />
            <CorpsCarte>
              <ListeDonnees className="grid-cols-1 sm:grid-cols-1 lg:grid-cols-1">
                <Donnee libelle="Date">{formatDate(commande.date)}</Donnee>
                <Donnee libelle="Réception">{formatDate(commande.dateReception)}</Donnee>
                <Donnee libelle="Demande d'origine">
                  {commande.pieceSource ? (
                    <Link href={`/achats/demandes/${commande.pieceSource.id}`} className="text-[var(--accent)] hover:underline">{commande.pieceSource.numero}</Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Projet imputé">
                  {commande.projet ? (
                    <Link href={`/projets/${commande.projet.id}`} className="text-[var(--accent)] hover:underline">{commande.projet.nom}</Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Référence fournisseur">{commande.reference}</Donnee>
                <Donnee libelle="Total TTC">{formatMontant(commande.totalTTC)}</Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <Historique entite="PieceAchat" entiteId={commande.id} />
        </div>
      </div>
    </>
  );
}
