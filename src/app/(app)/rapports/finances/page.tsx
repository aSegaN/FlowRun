import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { exigerPermission, peut } from "@/lib/autorisation";
import { rapportFinancier } from "@/lib/rapports";
import { formatMontantCompact } from "@/lib/utils";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur, BarreRepartition } from "@/components/ui/tuile";
import { GrapheFluxMensuels, GrapheAnciennete } from "@/components/rapports/graphes";
import { BoutonExportRapport } from "@/components/rapports/bouton-export-rapport";

export const metadata: Metadata = { title: "Rapport financier" };
export const dynamic = "force-dynamic";

export default async function PageRapportFinancier() {
  const session = await exigerPermission("rapport.lire");
  if (!peut(session, "facture.lire") || !peut(session, "mouvement.lire")) {
    redirect("/refus?p=mouvement.lire");
  }

  const r = await rapportFinancier();

  const tauxEncaissement =
    r.caFactureTotal > 0 ? Math.round((r.encaisseTotal / r.caFactureTotal) * 100) : null;

  const topClients = r.topClients.map((c) => ({
    libelle: c.nom,
    valeur: c.caFacture,
    href: `/tiers/${c.id}`,
  }));
  const caTopClients = r.topClients.reduce((s, c) => s + c.caFacture, 0);

  return (
    <>
      <EnTetePage
        titre="Rapport financier"
        description="Chiffre d'affaires, encaissements et décaissements sur douze mois, trésorerie et créances par ancienneté."
        fil={[{ libelle: "Rapports", href: "/rapports" }, { libelle: "Finances" }]}
        actions={peut(session, "rapport.exporter") ? <BoutonExportRapport rapport="finances" /> : undefined}
      />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur
          libelle="CA facturé"
          valeur={formatMontantCompact(r.caFactureTotal)}
          unite="F CFA"
          precision="HT, hors factures annulées"
          icone="ReceiptText"
          ton="marque"
        />
        <TuileIndicateur
          libelle="Encaissé"
          valeur={formatMontantCompact(r.encaisseTotal)}
          unite="F CFA"
          precision={tauxEncaissement !== null ? `${tauxEncaissement} % du CA facturé` : undefined}
          icone="ArrowDownLeft"
          ton="succes"
        />
        <TuileIndicateur
          libelle="Créances à recouvrer"
          valeur={formatMontantCompact(r.creancesTotal)}
          unite="F CFA"
          precision="Reste à payer, toutes factures"
          icone="Hourglass"
          ton={r.creancesTotal > 0 ? "attention" : "neutre"}
        />
        <TuileIndicateur
          libelle="Trésorerie"
          valeur={formatMontantCompact(r.tresorerie)}
          unite="F CFA"
          precision={`${formatMontantCompact(r.decaisseTotal)} décaissés au total`}
          icone="Wallet"
          ton={r.tresorerie >= 0 ? "info" : "danger"}
        />
      </section>

      <section className="mb-6">
        <Carte>
          <EnTeteCarte
            titre="Flux sur douze mois"
            description="CA facturé (HT), encaissements clients et décaissements, mois par mois."
          />
          <CorpsCarte>
            <GrapheFluxMensuels data={r.serie} />
          </CorpsCarte>
        </Carte>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Carte>
          <EnTeteCarte
            titre="Créances par ancienneté"
            description="Reste à payer des factures, selon le retard sur l'échéance."
          />
          <CorpsCarte>
            <GrapheAnciennete data={r.aging} />
          </CorpsCarte>
        </Carte>

        <Carte>
          <EnTeteCarte titre="Principaux clients" description="Par chiffre d'affaires facturé." />
          <CorpsCarte>
            {topClients.length === 0 ? (
              <EtatVide titre="Aucune facture" description="Le chiffre d'affaires apparaîtra ici." />
            ) : (
              <BarreRepartition lignes={topClients} total={caTopClients} formatValeur={formatMontantCompact} />
            )}
          </CorpsCarte>
        </Carte>
      </section>

      <p className="mt-4 text-[12px] leading-5 text-[var(--texte-faible)]">
        CA facturé en HT (hors factures annulées). Encaissé = mouvements d'encaissement client ;
        décaissé = paiements fournisseurs, dépenses et notes de frais (hors virements internes). Les
        créances sont le reste à payer réel (factures TTC moins encaissements et avoirs imputés).
      </p>
    </>
  );
}
