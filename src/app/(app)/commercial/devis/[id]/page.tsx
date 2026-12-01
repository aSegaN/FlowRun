import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { estDevis, LIBELLE_TYPE_PIECE, LIBELLE_STATUT_VENTE } from "@/lib/ventes";
import { formatDate } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { PieceLignes } from "@/components/piece-lignes";
import { Historique } from "@/components/historique";
import { ActionsDevis } from "./actions-devis";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const d = await prisma.pieceVente.findUnique({ where: { id }, select: { numero: true } });
  return { title: d?.numero ?? "Devis" };
}

export default async function PageDevisDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("devis.lire");
  const { id } = await params;

  const piece = await prisma.pieceVente.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, raisonSociale: true, code: true } },
      projet: { select: { id: true, nom: true, code: true } },
      lignes: { orderBy: { ordre: "asc" } },
      piecesFilles: { select: { id: true, numero: true, type: true, statut: true } },
    },
  });
  if (!piece || !estDevis(piece.type)) notFound();

  const expire =
    piece.dateValidite !== null && piece.dateValidite < new Date() && ["BROUILLON", "ENVOYE"].includes(piece.statut);
  const modifiable = piece.statut === "BROUILLON" && peut(session, "devis.modifier");

  return (
    <>
      <EnTetePage
        titre={`${LIBELLE_TYPE_PIECE[piece.type as "DEVIS"]} ${piece.numero}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Link href={`/tiers/${piece.client.id}`} className="text-[var(--accent)] hover:underline">
              {piece.client.raisonSociale}
            </Link>
            {piece.projet && (
              <>
                <span className="text-[var(--texte-faible)]">·</span>
                <Link href={`/projets/${piece.projet.id}`} className="text-[var(--accent)] hover:underline">
                  {piece.projet.nom}
                </Link>
              </>
            )}
          </span>
        }
        badge={<BadgeStatut statut={piece.statut} libelle={LIBELLE_STATUT_VENTE[piece.statut]} />}
        fil={[{ libelle: "Commercial" }, { libelle: "Devis", href: "/commercial/devis" }, { libelle: piece.numero }]}
        actions={
          <>
            <Link href={`/impression/devis/${id}`} target="_blank">
              <Bouton variante="secondaire">
                <Printer className="size-3.5" aria-hidden />
                Imprimer / PDF
              </Bouton>
            </Link>
            {modifiable && (
              <Link href={`/commercial/devis/${id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      {expire && (
        <div className="mb-5 rounded-[var(--radius-md)] bg-[var(--attention-fond)] px-4 py-3 text-[13px] text-[var(--attention-texte)]">
          La validité de ce devis est dépassée ({formatDate(piece.dateValidite)}). Mettez-le à jour avant de poursuivre.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {["BROUILLON", "ENVOYE", "ACCEPTE", "REFUSE", "EXPIRE"].includes(piece.statut) && (
            <Carte>
              <EnTeteCarte titre="Actions" description="Faites évoluer le devis dans son cycle de vie." />
              <CorpsCarte>
                <ActionsDevis
                  id={piece.id}
                  statut={piece.statut}
                  peutValider={peut(session, "devis.valider")}
                  peutCommander={peut(session, "commande_client.creer")}
                  peutFacturer={peut(session, "facture.creer")}
                />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre={piece.objet ?? "Détail des lignes"} />
            <PieceLignes lignes={piece.lignes} piece={piece} />
          </Carte>

          {piece.piecesFilles.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Pièces liées" description="Documents issus de ce devis." />
              <ul className="divide-y divide-[var(--bordure)]">
                {piece.piecesFilles.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`/commercial/${f.type === "COMMANDE" ? "commandes" : "factures"}/${f.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                    >
                      <span className="flex items-center gap-2">
                        <CodePiece>{f.numero}</CodePiece>
                        <span className="text-[13px] text-[var(--texte-doux)]">
                          {LIBELLE_TYPE_PIECE[f.type as "COMMANDE"]}
                        </span>
                      </span>
                      <BadgeStatut statut={f.statut} libelle={LIBELLE_STATUT_VENTE[f.statut]} />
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
                <Donnee libelle="Date">{formatDate(piece.date)}</Donnee>
                <Donnee libelle="Validité">{formatDate(piece.dateValidite)}</Donnee>
                <Donnee libelle="Interlocuteur">{piece.contactNom}</Donnee>
                <Donnee libelle="Régime">
                  {piece.assujettiTva ? `TVA ${piece.tauxTva} %` : "CGU — sans TVA"}
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          {piece.conditions && (
            <Carte>
              <EnTeteCarte titre="Conditions" />
              <CorpsCarte>
                <p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                  {piece.conditions}
                </p>
              </CorpsCarte>
            </Carte>
          )}

          {piece.notes && (
            <Carte>
              <EnTeteCarte titre="Notes internes" />
              <CorpsCarte>
                <p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">{piece.notes}</p>
              </CorpsCarte>
            </Carte>
          )}

          <Historique entite="PieceVente" entiteId={piece.id} />
        </div>
      </div>
    </>
  );
}
