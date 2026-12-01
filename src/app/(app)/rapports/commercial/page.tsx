import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { exigerPermission, peut } from "@/lib/autorisation";
import { rapportCommercial } from "@/lib/rapports";
import { formatMontantCompact } from "@/lib/utils";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur, BarreRepartition } from "@/components/ui/tuile";
import { GrapheEntonnoir, GraphePipeline, GrapheRepartition } from "@/components/rapports/graphes";
import { BoutonExportRapport } from "@/components/rapports/bouton-export-rapport";

export const metadata: Metadata = { title: "Rapport commercial" };
export const dynamic = "force-dynamic";

export default async function PageRapportCommercial() {
  const session = await exigerPermission("rapport.lire");
  if (!peut(session, "devis.lire")) redirect("/refus?p=devis.lire");

  const r = await rapportCommercial();

  const statutDevis = r.parStatutDevis.map((s) => ({ libelle: s.libelle, valeur: s.nb }));
  const topClients = r.topClients.map((c) => ({
    libelle: c.nom,
    valeur: c.caFacture,
    href: `/tiers/${c.id}`,
  }));
  const caTop = r.topClients.reduce((s, c) => s + c.caFacture, 0);

  return (
    <>
      <EnTetePage
        titre="Rapport commercial"
        description="Entonnoir devis → commande → facture, taux de conversion et chiffre d'affaires sur les douze derniers mois."
        fil={[{ libelle: "Rapports", href: "/rapports" }, { libelle: "Commercial" }]}
        actions={peut(session, "rapport.exporter") ? <BoutonExportRapport rapport="commercial" /> : undefined}
      />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur
          libelle="Devis émis"
          valeur={formatMontantCompact(r.devisEmis.montant)}
          unite="F CFA"
          precision={`${r.devisEmis.nb} devis`}
          icone="FileText"
          ton="marque"
        />
        <TuileIndicateur
          libelle="Taux d'acceptation"
          valeur={r.tauxAcceptation !== null ? `${r.tauxAcceptation} %` : "—"}
          precision={`${r.devisAcceptes.nb} devis acceptés`}
          icone="CheckCircle2"
          ton={
            r.tauxAcceptation === null ? "neutre" : r.tauxAcceptation >= 50 ? "succes" : r.tauxAcceptation >= 25 ? "attention" : "danger"
          }
        />
        <TuileIndicateur
          libelle="Commandes"
          valeur={formatMontantCompact(r.commandes.montant)}
          unite="F CFA"
          precision={`${r.commandes.nb} commande${r.commandes.nb > 1 ? "s" : ""}`}
          icone="ClipboardList"
          ton="info"
        />
        <TuileIndicateur
          libelle="CA facturé"
          valeur={formatMontantCompact(r.factures.montant)}
          unite="F CFA"
          precision={r.tauxFacturation !== null ? `${r.tauxFacturation} % des commandes facturées` : `${r.factures.nb} factures`}
          icone="Receipt"
          ton="succes"
        />
      </section>

      <section className="mb-6 grid gap-4 lg:grid-cols-2">
        <Carte>
          <EnTeteCarte titre="Entonnoir commercial" description="Montant HT à chaque étape, sur la période." />
          <CorpsCarte>
            <GrapheEntonnoir data={r.entonnoir} />
          </CorpsCarte>
        </Carte>
        <Carte>
          <EnTeteCarte titre="Devis par statut" description="Nombre de devis par état." />
          <CorpsCarte>
            <GrapheRepartition data={statutDevis} suffixe=" devis" />
          </CorpsCarte>
        </Carte>
      </section>

      <section className="mb-6">
        <Carte>
          <EnTeteCarte
            titre="Pipeline sur douze mois"
            description="Montants HT des devis émis, commandes et factures, mois par mois."
          />
          <CorpsCarte>
            <GraphePipeline data={r.serie} />
          </CorpsCarte>
        </Carte>
      </section>

      <section>
        <Carte>
          <EnTeteCarte titre="Principaux clients" description="Par chiffre d'affaires facturé sur la période." />
          <CorpsCarte>
            {topClients.length === 0 ? (
              <EtatVide titre="Aucune facture" description="Le chiffre d'affaires par client apparaîtra ici." />
            ) : (
              <BarreRepartition lignes={topClients} total={caTop} formatValeur={formatMontantCompact} />
            )}
          </CorpsCarte>
        </Carte>
      </section>

      <p className="mt-4 text-[12px] leading-5 text-[var(--texte-faible)]">
        Activité des douze derniers mois. Devis émis = hors brouillons ; acceptés = devis acceptés ou
        transformés en commande. Taux de facturation = nombre de factures rapporté au nombre de
        commandes. Tous les montants sont en HT.
      </p>
    </>
  );
}
