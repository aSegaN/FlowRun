import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import {
  estFacture, LIBELLE_TYPE_PIECE, LIBELLE_STATUT_VENTE, peutCreerAvoir, joursDeRetard,
} from "@/lib/ventes";
import { montantRegleFacture } from "@/lib/reglement";
import { formatDate, formatDateHeure, formatMontant } from "@/lib/utils";
import { LIBELLE_MODE_PAIEMENT } from "@/lib/validation-ventes";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { TuileIndicateur } from "@/components/ui/tuile";
import { PieceLignes } from "@/components/piece-lignes";
import { Historique } from "@/components/historique";
import { PanneauEncaissement, PanneauAvoir } from "./panneaux";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const f = await prisma.pieceVente.findUnique({ where: { id }, select: { numero: true } });
  return { title: f?.numero ?? "Facture" };
}

export default async function PageFactureDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("facture.lire");
  const { id } = await params;

  const facture = await prisma.pieceVente.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, raisonSociale: true } },
      projet: { select: { id: true, nom: true } },
      lignes: { orderBy: { ordre: "asc" } },
      pieceSource: { select: { id: true, numero: true, type: true } },
      mouvements: {
        where: { sens: "ENTREE" },
        orderBy: { date: "desc" },
        include: { compte: { select: { libelle: true } } },
      },
      piecesFilles: { where: { type: "AVOIR" }, select: { id: true, numero: true, totalTTC: true, statut: true, objet: true } },
    },
  });
  if (!facture || !estFacture(facture.type)) notFound();

  const [regle, comptes] = await Promise.all([
    montantRegleFacture(facture.id),
    peut(session, "encaissement.creer")
      ? prisma.compte.findMany({ where: { archiveLe: null, actif: true }, select: { id: true, libelle: true }, orderBy: { libelle: "asc" } })
      : Promise.resolve([]),
  ]);

  const reste = facture.totalTTC - regle;
  const retard = joursDeRetard(facture.dateEcheance, reste);
  const soldee = reste <= 0;

  return (
    <>
      <EnTetePage
        titre={`${LIBELLE_TYPE_PIECE[facture.type as "FACTURE"]} ${facture.numero}`}
        description={
          <Link href={`/tiers/${facture.client.id}`} className="text-[var(--accent)] hover:underline">
            {facture.client.raisonSociale}
          </Link>
        }
        badge={
          <>
            <BadgeStatut statut={facture.statut} libelle={LIBELLE_STATUT_VENTE[facture.statut]} />
            {facture.type === "FACTURE_ACOMPTE" && <Badge ton="neutre">Acompte</Badge>}
          </>
        }
        fil={[{ libelle: "Commercial" }, { libelle: "Factures", href: "/commercial/factures" }, { libelle: facture.numero }]}
        actions={
          <Link href={`/impression/factures/${id}`} target="_blank">
            <Bouton variante="secondaire">
              <Printer className="size-3.5" aria-hidden />
              Imprimer / PDF
            </Bouton>
          </Link>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Total TTC" valeur={formatMontant(facture.totalTTC, false)} unite="F CFA" icone="Receipt" />
        <TuileIndicateur libelle="Encaissé" valeur={formatMontant(regle, false)} unite="F CFA" icone="Banknote" ton="succes" />
        <TuileIndicateur
          libelle="Reste à payer"
          valeur={formatMontant(Math.max(0, reste), false)}
          unite="F CFA"
          precision={retard > 0 ? `En retard de ${retard} j` : undefined}
          icone="Clock"
          ton={soldee ? "succes" : retard > 0 ? "danger" : "attention"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {!soldee && facture.statut !== "ANNULEE" && peut(session, "encaissement.creer") && (
            <Carte>
              <EnTeteCarte titre="Encaissement" description="L'argent reçu se saisit ici, en trésorerie ; le statut de la facture se met à jour automatiquement." />
              <CorpsCarte>
                <PanneauEncaissement factureId={facture.id} resteAPayer={reste} comptes={comptes} />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre={facture.objet ?? "Détail des lignes"} />
            <PieceLignes lignes={facture.lignes} piece={facture} />
          </Carte>

          {facture.mouvements.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Encaissements" />
              <ul className="divide-y divide-[var(--bordure)]">
                {facture.mouvements.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-medium text-[var(--texte)]">
                        {formatMontant(m.montant)}
                        {m.annuleLe && <Badge ton="danger" className="ml-2">Annulé</Badge>}
                      </span>
                      <span className="block text-[12px] text-[var(--texte-faible)]">
                        {formatDate(m.date)} · {m.compte.libelle} · {LIBELLE_MODE_PAIEMENT[m.modePaiement]}
                        {m.reference ? ` · ${m.reference}` : ""}
                      </span>
                    </span>
                    <CodePiece>{m.numero}</CodePiece>
                  </li>
                ))}
              </ul>
            </Carte>
          )}

          {facture.piecesFilles.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Avoirs" />
              <ul className="divide-y divide-[var(--bordure)]">
                {facture.piecesFilles.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-medium text-[var(--danger-texte)]">
                        − {formatMontant(a.totalTTC)}
                      </span>
                      {a.objet && <span className="block text-[12px] text-[var(--texte-faible)]">{a.objet}</span>}
                    </span>
                    <Link href={`/impression/factures/${a.id}`} target="_blank">
                      <CodePiece>{a.numero}</CodePiece>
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
                <Donnee libelle="Date d'émission">{formatDate(facture.date)}</Donnee>
                <Donnee libelle="Échéance">
                  <span className={retard > 0 ? "text-[var(--danger-texte)]" : undefined}>
                    {formatDate(facture.dateEcheance)}
                  </span>
                </Donnee>
                <Donnee libelle="Origine">
                  {facture.pieceSource ? (
                    <Link
                      href={`/commercial/${facture.pieceSource.type === "COMMANDE" ? "commandes" : "devis"}/${facture.pieceSource.id}`}
                      className="text-[var(--accent)] hover:underline"
                    >
                      {facture.pieceSource.numero}
                    </Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Projet">
                  {facture.projet ? (
                    <Link href={`/projets/${facture.projet.id}`} className="text-[var(--accent)] hover:underline">
                      {facture.projet.nom}
                    </Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Régime">
                  {facture.assujettiTva ? `TVA ${facture.tauxTva} %` : "CGU — sans TVA"}
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          {peutCreerAvoir(facture.type, facture.statut) && peut(session, "facture.annuler") && (
            <Carte>
              <EnTeteCarte titre="Avoir" description="Corrige une facture émise sans l'effacer." />
              <CorpsCarte>
                <PanneauAvoir factureId={facture.id} totalTTC={facture.totalTTC} />
              </CorpsCarte>
            </Carte>
          )}

          <Historique entite="PieceVente" entiteId={facture.id} />
        </div>
      </div>
    </>
  );
}
