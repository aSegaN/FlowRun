import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_STATUT_ACHAT, LIBELLE_TYPE_ACHAT, peutCommander } from "@/lib/achats";
import { formatDate, formatDateHeure } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { BadgeStatut } from "@/components/ui/badge";
import { PieceLignes } from "@/components/piece-lignes";
import { Historique } from "@/components/historique";
import { ActionsDemande } from "../actions-ligne";
import { PanneauCommandeF } from "./transformation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const d = await prisma.pieceAchat.findUnique({ where: { id }, select: { numero: true } });
  return { title: d?.numero ?? "Demande" };
}

export default async function PageDemandeDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("demande_achat.lire");
  const { id } = await params;

  const demande = await prisma.pieceAchat.findUnique({
    where: { id },
    include: {
      fournisseur: { select: { id: true, raisonSociale: true } },
      projet: { select: { id: true, nom: true } },
      lignes: { orderBy: { ordre: "asc" } },
      piecesFilles: { select: { id: true, numero: true, type: true, statut: true } },
    },
  });
  if (!demande || demande.type !== "DEMANDE_ACHAT") notFound();

  const lignes = demande.lignes.map((l) => ({ ...l, remisePct: 0 }));
  const fournisseurs = peutCommander(demande.type, demande.statut) && peut(session, "commande_fournisseur.creer")
    ? await prisma.tiers.findMany({ where: { archiveLe: null, natures: { contains: "FOURNISSEUR" } }, select: { id: true, raisonSociale: true }, orderBy: { raisonSociale: "asc" } })
    : [];

  return (
    <>
      <EnTetePage
        titre={`Demande d'achat ${demande.numero}`}
        description={demande.objet ?? undefined}
        badge={<BadgeStatut statut={demande.statut} libelle={LIBELLE_STATUT_ACHAT[demande.statut]} />}
        fil={[{ libelle: "Achats" }, { libelle: "Demandes", href: "/achats/demandes" }, { libelle: demande.numero }]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {demande.statut === "SOUMISE" && peut(session, "demande_achat.valider") && (
            <Carte>
              <EnTeteCarte titre="Approbation" description="L'approbation doit être faite par une personne différente du demandeur." />
              <CorpsCarte>
                <ActionsDemande id={demande.id} statut={demande.statut} peutValider />
              </CorpsCarte>
            </Carte>
          )}

          {peutCommander(demande.type, demande.statut) && peut(session, "commande_fournisseur.creer") && (
            <Carte>
              <EnTeteCarte titre="Passer commande" description="Transforme la demande approuvée en commande fournisseur." />
              <CorpsCarte>
                <PanneauCommandeF demandeId={demande.id} fournisseurs={fournisseurs} fournisseurActuel={demande.fournisseurId} />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre="Lignes demandées" />
            <PieceLignes lignes={lignes} piece={{ ...demande, totalRemise: 0 }} />
          </Carte>

          {demande.piecesFilles.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Pièces liées" />
              <ul className="divide-y divide-[var(--bordure)]">
                {demande.piecesFilles.map((f) => (
                  <li key={f.id}>
                    <Link href={`/achats/commandes/${f.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]">
                      <span className="flex items-center gap-2">
                        <CodePiece>{f.numero}</CodePiece>
                        <span className="text-[13px] text-[var(--texte-doux)]">{LIBELLE_TYPE_ACHAT[f.type as "COMMANDE_FOURNISSEUR"]}</span>
                      </span>
                      <BadgeStatut statut={f.statut} libelle={LIBELLE_STATUT_ACHAT[f.statut]} />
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
                <Donnee libelle="Date">{formatDate(demande.date)}</Donnee>
                <Donnee libelle="Fournisseur pressenti">
                  {demande.fournisseur ? (
                    <Link href={`/tiers/${demande.fournisseur.id}`} className="text-[var(--accent)] hover:underline">{demande.fournisseur.raisonSociale}</Link>
                  ) : "À déterminer"}
                </Donnee>
                <Donnee libelle="Projet imputé">
                  {demande.projet ? (
                    <Link href={`/projets/${demande.projet.id}`} className="text-[var(--accent)] hover:underline">{demande.projet.nom}</Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Référence">{demande.reference}</Donnee>
                {demande.approuveLe && <Donnee libelle="Approuvée le">{formatDateHeure(demande.approuveLe)}</Donnee>}
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          {demande.notes && (
            <Carte>
              <EnTeteCarte titre="Notes" />
              <CorpsCarte><p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">{demande.notes}</p></CorpsCarte>
            </Carte>
          )}

          <Historique entite="PieceAchat" entiteId={demande.id} />
        </div>
      </div>
    </>
  );
}
