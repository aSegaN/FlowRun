import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_STATUT_VENTE, LIBELLE_TYPE_PIECE, peutFacturer } from "@/lib/ventes";
import { formatDate, formatMontant } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { BadgeStatut } from "@/components/ui/badge";
import { PieceLignes } from "@/components/piece-lignes";
import { Historique } from "@/components/historique";
import { PanneauFacturation } from "./facturation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const c = await prisma.pieceVente.findUnique({ where: { id }, select: { numero: true } });
  return { title: c?.numero ?? "Commande" };
}

export default async function PageCommandeDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("commande_client.lire");
  const { id } = await params;

  const [commande, societe] = await Promise.all([
    prisma.pieceVente.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, raisonSociale: true } },
        projet: { select: { id: true, nom: true } },
        lignes: { orderBy: { ordre: "asc" } },
        pieceSource: { select: { id: true, numero: true } },
        piecesFilles: { select: { id: true, numero: true, type: true, statut: true, totalTTC: true } },
      },
    }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);
  if (!commande || commande.type !== "COMMANDE") notFound();

  const dejaFacture = commande.piecesFilles.reduce((s, f) => s + f.totalTTC, 0);
  const facturable = peutFacturer(commande.type, commande.statut) && peut(session, "facture.creer");

  return (
    <>
      <EnTetePage
        titre={`Commande ${commande.numero}`}
        description={
          <Link href={`/tiers/${commande.client.id}`} className="text-[var(--accent)] hover:underline">
            {commande.client.raisonSociale}
          </Link>
        }
        badge={<BadgeStatut statut={commande.statut} libelle={LIBELLE_STATUT_VENTE[commande.statut]} />}
        fil={[{ libelle: "Commercial" }, { libelle: "Commandes", href: "/commercial/commandes" }, { libelle: commande.numero }]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {facturable && (
            <Carte>
              <EnTeteCarte
                titre="Facturation"
                description={
                  dejaFacture > 0
                    ? `Déjà facturé : ${formatMontant(dejaFacture)} sur ${formatMontant(commande.totalTTC)}.`
                    : "Émettez une facture totale ou un acompte."
                }
              />
              <CorpsCarte>
                <PanneauFacturation
                  commandeId={commande.id}
                  totalTTC={commande.totalTTC}
                  delaiDefaut={societe?.delaiPaiementJours ?? 30}
                />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre={commande.objet ?? "Détail des lignes"} />
            <PieceLignes lignes={commande.lignes} piece={commande} />
          </Carte>

          {commande.piecesFilles.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Factures émises" />
              <ul className="divide-y divide-[var(--bordure)]">
                {commande.piecesFilles.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`/commercial/factures/${f.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                    >
                      <span className="flex items-center gap-2">
                        <CodePiece>{f.numero}</CodePiece>
                        <span className="text-[13px] text-[var(--texte-doux)]">
                          {LIBELLE_TYPE_PIECE[f.type as "FACTURE"]}
                        </span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="tabulaire text-[13px] text-[var(--texte-doux)]">
                          {formatMontant(f.totalTTC, false)}
                        </span>
                        <BadgeStatut statut={f.statut} libelle={LIBELLE_STATUT_VENTE[f.statut]} />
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
                <Donnee libelle="Devis d'origine">
                  {commande.pieceSource ? (
                    <Link
                      href={`/commercial/devis/${commande.pieceSource.id}`}
                      className="text-[var(--accent)] hover:underline"
                    >
                      {commande.pieceSource.numero}
                    </Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Projet">
                  {commande.projet ? (
                    <Link href={`/projets/${commande.projet.id}`} className="text-[var(--accent)] hover:underline">
                      {commande.projet.nom}
                    </Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Total TTC">{formatMontant(commande.totalTTC)}</Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <Historique entite="PieceVente" entiteId={commande.id} />
        </div>
      </div>
    </>
  );
}
