import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_STATUT_ACHAT } from "@/lib/achats";
import { montantPayeFacture } from "@/lib/paiement-achat";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_MODE_PAIEMENT } from "@/lib/validation-ventes";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { PieceLignes } from "@/components/piece-lignes";
import { Historique } from "@/components/historique";
import { PanneauPaiement } from "./paiement";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const f = await prisma.pieceAchat.findUnique({ where: { id }, select: { numero: true } });
  return { title: f?.numero ?? "Facture fournisseur" };
}

export default async function PageFactureFDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("facture_fournisseur.lire");
  const { id } = await params;

  const facture = await prisma.pieceAchat.findUnique({
    where: { id },
    include: {
      fournisseur: { select: { id: true, raisonSociale: true } },
      projet: { select: { id: true, nom: true } },
      lignes: { orderBy: { ordre: "asc" } },
      pieceSource: { select: { id: true, numero: true } },
      mouvements: { where: { sens: "SORTIE" }, orderBy: { date: "desc" }, include: { compte: { select: { libelle: true } } } },
    },
  });
  if (!facture || facture.type !== "FACTURE_FOURNISSEUR") notFound();

  const [paye, comptes] = await Promise.all([
    montantPayeFacture(facture.id),
    peut(session, "mouvement.creer")
      ? prisma.compte.findMany({ where: { archiveLe: null, actif: true }, select: { id: true, libelle: true }, orderBy: { libelle: "asc" } })
      : Promise.resolve([]),
  ]);
  const reste = facture.totalTTC - paye;
  const soldee = reste <= 0;
  const lignes = facture.lignes.map((l) => ({ ...l, remisePct: 0 }));
  const retard = facture.dateEcheance && facture.dateEcheance < new Date() && reste > 0;

  return (
    <>
      <EnTetePage
        titre={`Facture fournisseur ${facture.numero}`}
        description={facture.fournisseur ? (
          <Link href={`/tiers/${facture.fournisseur.id}`} className="text-[var(--accent)] hover:underline">{facture.fournisseur.raisonSociale}</Link>
        ) : undefined}
        badge={
          <>
            <BadgeStatut statut={facture.statut} libelle={LIBELLE_STATUT_ACHAT[facture.statut]} />
            {facture.reference && <Badge ton="neutre">réf. {facture.reference}</Badge>}
          </>
        }
        fil={[{ libelle: "Achats" }, { libelle: "Factures", href: "/achats/factures" }, { libelle: facture.numero }]}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Total TTC" valeur={formatMontant(facture.totalTTC, false)} unite="F CFA" icone="FileText" />
        <TuileIndicateur libelle="Payé" valeur={formatMontant(paye, false)} unite="F CFA" icone="Banknote" ton="succes" />
        <TuileIndicateur libelle="Reste à payer" valeur={formatMontant(Math.max(0, reste), false)} unite="F CFA" precision={retard ? "Échéance dépassée" : undefined} icone="Clock" ton={soldee ? "succes" : retard ? "danger" : "attention"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {!soldee && facture.statut !== "ANNULEE" && peut(session, "mouvement.creer") && (
            <Carte>
              <EnTeteCarte titre="Paiement" description="Le décaissement se saisit ici, en trésorerie ; le statut de la facture se met à jour automatiquement." />
              <CorpsCarte>
                <PanneauPaiement factureId={facture.id} resteAPayer={reste} comptes={comptes} />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre={facture.objet ?? "Détail"} />
            <PieceLignes lignes={lignes} piece={{ ...facture, totalRemise: 0 }} />
          </Carte>

          {facture.mouvements.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Paiements" />
              <ul className="divide-y divide-[var(--bordure)]">
                {facture.mouvements.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-medium text-[var(--texte)]">
                        {formatMontant(m.montant)}
                        {m.annuleLe && <Badge ton="danger" className="ml-2">Annulé</Badge>}
                      </span>
                      <span className="block text-[12px] text-[var(--texte-faible)]">
                        {formatDate(m.date)} · {m.compte.libelle} · {LIBELLE_MODE_PAIEMENT[m.modePaiement]}{m.reference ? ` · ${m.reference}` : ""}
                      </span>
                    </span>
                    <CodePiece>{m.numero}</CodePiece>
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
                <Donnee libelle="Date">{formatDate(facture.date)}</Donnee>
                <Donnee libelle="Échéance"><span className={retard ? "text-[var(--danger-texte)]" : undefined}>{formatDate(facture.dateEcheance)}</span></Donnee>
                <Donnee libelle="Référence fournisseur">{facture.reference}</Donnee>
                <Donnee libelle="Commande d'origine">
                  {facture.pieceSource ? (
                    <Link href={`/achats/commandes/${facture.pieceSource.id}`} className="text-[var(--accent)] hover:underline">{facture.pieceSource.numero}</Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Projet imputé">
                  {facture.projet ? (
                    <Link href={`/projets/${facture.projet.id}`} className="text-[var(--accent)] hover:underline">{facture.projet.nom}</Link>
                  ) : null}
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <Historique entite="PieceAchat" entiteId={facture.id} />
        </div>
      </div>
    </>
  );
}
