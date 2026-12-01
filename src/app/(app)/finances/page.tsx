import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerModule, peut } from "@/lib/autorisation";
import { lireSession } from "@/lib/session";
import { soldesComptes } from "@/lib/tresorerie";
import { joursDeRetard } from "@/lib/ventes";
import { formatDate, formatMontant, formatMontantCompact } from "@/lib/utils";
import { LIBELLE_TYPE_COMPTE } from "@/lib/validation-ventes";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur } from "@/components/ui/tuile";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";

export const metadata: Metadata = { title: "Pilotage financier" };
export const dynamic = "force-dynamic";

export default async function PageFinances() {
  await exigerModule("finances");
  const session = await lireSession();
  const maintenant = new Date();

  const typeFacture = { in: ["FACTURE", "FACTURE_ACOMPTE"] };

  const [comptes, caEmis, caEncaisse, impayees, depensesPayees, aApprouver] = await Promise.all([
    soldesComptes(),
    prisma.pieceVente.aggregate({ where: { type: typeFacture, statut: { not: "ANNULEE" } }, _sum: { totalTTC: true } }),
    prisma.mouvement.aggregate({ where: { nature: "ENCAISSEMENT_CLIENT", annuleLe: null }, _sum: { montant: true } }),
    prisma.pieceVente.findMany({
      where: { type: typeFacture, statut: { in: ["EMISE", "PARTIELLE", "EN_RETARD"] } },
      include: { client: { select: { raisonSociale: true } } },
      orderBy: { dateEcheance: "asc" },
    }),
    prisma.mouvement.aggregate({
      where: { nature: { in: ["DEPENSE", "NOTE_FRAIS", "PAIEMENT_FOURNISSEUR"] }, annuleLe: null },
      _sum: { montant: true },
    }),
    prisma.depense.aggregate({ where: { statut: "SOUMISE" }, _sum: { montantTTC: true }, _count: true }),
  ]);

  // Reste à payer par facture impayée (encaissements groupés + avoirs).
  const ids = impayees.map((f) => f.id);
  const [enc, avo] = await Promise.all([
    ids.length
      ? prisma.mouvement.groupBy({ by: ["pieceVenteId"], where: { pieceVenteId: { in: ids }, sens: "ENTREE", annuleLe: null }, _sum: { montant: true } })
      : [],
    ids.length
      ? prisma.pieceVente.groupBy({ by: ["pieceSourceId"], where: { pieceSourceId: { in: ids }, type: "AVOIR", statut: { not: "ANNULE" } }, _sum: { totalTTC: true } })
      : [],
  ]);
  const regle = new Map<string, number>();
  for (const e of enc) if (e.pieceVenteId) regle.set(e.pieceVenteId, e._sum.montant ?? 0);
  for (const a of avo) if (a.pieceSourceId) regle.set(a.pieceSourceId, (regle.get(a.pieceSourceId) ?? 0) + (a._sum.totalTTC ?? 0));

  const creances = impayees.map((f) => {
    const reste = f.totalTTC - (regle.get(f.id) ?? 0);
    return { ...f, reste, retard: joursDeRetard(f.dateEcheance, reste, maintenant) };
  });
  const totalCreances = creances.reduce((s, c) => s + c.reste, 0);
  const creancesEnRetard = creances.filter((c) => c.retard > 0);
  const totalRetard = creancesEnRetard.reduce((s, c) => s + c.reste, 0);

  const tresorerie = comptes.reduce((s, c) => s + c.solde, 0);
  const encaisse = caEncaisse._sum.montant ?? 0;
  const sorties = depensesPayees._sum.montant ?? 0;

  return (
    <>
      <EnTetePage
        titre="Pilotage financier"
        description="Trésorerie, encaissements, créances et dépenses — consolidés en temps réel à partir des pièces et des mouvements."
        fil={[{ libelle: "Finances" }]}
        actions={
          <Link href="/finances/tresorerie">
            <Bouton variante="secondaire">
              Trésorerie
              <ArrowRight className="size-3.5" aria-hidden />
            </Bouton>
          </Link>
        }
      />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur
          libelle="Trésorerie disponible"
          valeur={formatMontantCompact(tresorerie)}
          unite="F CFA"
          precision={`${comptes.length} compte${comptes.length > 1 ? "s" : ""}`}
          icone="Wallet"
          ton="marque"
          href="/finances/tresorerie"
        />
        <TuileIndicateur
          libelle="Créances clients"
          valeur={formatMontantCompact(totalCreances)}
          unite="F CFA"
          precision={`${creances.length} facture${creances.length > 1 ? "s" : ""} impayée${creances.length > 1 ? "s" : ""}`}
          icone="Clock"
          ton={totalRetard > 0 ? "danger" : "attention"}
          href="/commercial/factures?statut=EMISE"
        />
        <TuileIndicateur
          libelle="Encaissé (cumul)"
          valeur={formatMontantCompact(encaisse)}
          unite="F CFA"
          precision={`sur ${formatMontant(caEmis._sum.totalTTC ?? 0)} facturés`}
          icone="Banknote"
          ton="succes"
        />
        <TuileIndicateur
          libelle="Dépenses payées"
          valeur={formatMontantCompact(sorties)}
          unite="F CFA"
          precision={aApprouver._count > 0 ? `${aApprouver._count} à approuver` : undefined}
          icone="ReceiptText"
          href="/finances/depenses"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Carte className="lg:col-span-2">
          <EnTeteCarte
            titre="Créances à recouvrer"
            description="Factures émises non soldées, les plus urgentes en tête."
            action={
              <Link href="/commercial/factures">
                <Bouton variante="discret" taille="sm">
                  Toutes les factures
                  <ArrowRight className="size-3.5" aria-hidden />
                </Bouton>
              </Link>
            }
          />
          {creances.length === 0 ? (
            <CorpsCarte>
              <p className="py-6 text-center text-[13px] text-[var(--texte-doux)]">
                Aucune créance en cours. Tout est encaissé.
              </p>
            </CorpsCarte>
          ) : (
            <ul className="divide-y divide-[var(--bordure)]">
              {creances.slice(0, 8).map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/commercial/factures/${c.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <CodePiece>{c.numero}</CodePiece>
                        <span className="truncate text-[13px] text-[var(--texte)]">{c.client.raisonSociale}</span>
                      </span>
                      <span className="mt-0.5 block text-[12px] text-[var(--texte-faible)]">
                        Échéance {formatDate(c.dateEcheance)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      {c.retard > 0 && <Badge ton="danger">{c.retard} j de retard</Badge>}
                      <span className="tabulaire text-[13px] font-medium text-[var(--texte)]">
                        {formatMontant(c.reste, false)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>

        <div className="space-y-4">
          {totalRetard > 0 && (
            <Carte>
              <CorpsCarte>
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--danger-fond)] text-[var(--danger-texte)]">
                    <AlertTriangle className="size-4.5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--texte)]">
                      {formatMontant(totalRetard)} en retard
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-5 text-[var(--texte-doux)]">
                      {creancesEnRetard.length} facture{creancesEnRetard.length > 1 ? "s" : ""} au-delà de
                      l&apos;échéance. Relancez les clients concernés.
                    </p>
                  </div>
                </div>
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre="Soldes par compte" />
            {comptes.length === 0 ? (
              <CorpsCarte>
                <p className="text-[13px] text-[var(--texte-doux)]">
                  Aucun compte.{" "}
                  {peut(session, "compte.creer") && (
                    <Link href="/finances/comptes" className="text-[var(--accent)] hover:underline">
                      En créer un
                    </Link>
                  )}
                </p>
              </CorpsCarte>
            ) : (
              <ul className="divide-y divide-[var(--bordure)]">
                {comptes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] text-[var(--texte)]">{c.libelle}</span>
                      <Badge ton="neutre">{LIBELLE_TYPE_COMPTE[c.type]}</Badge>
                    </span>
                    <span className="tabulaire text-[13.5px] font-semibold text-[var(--texte)]">
                      {formatMontant(c.solde, false)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        </div>
      </div>

      <p className="mt-6 text-[12px] leading-5 text-[var(--texte-faible)]">
        Créances et trésorerie calculées à partir des factures émises et des mouvements non annulés.
        Le rapprochement bancaire et les états SYSCOHADA relèvent de l&apos;expert-comptable.
      </p>
    </>
  );
}
