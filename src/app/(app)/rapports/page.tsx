import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, Wallet, Handshake, ArrowRight } from "lucide-react";
import { exigerPermission, peut } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { Carte } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Rapports" };
export const dynamic = "force-dynamic";

export default async function PageRapports() {
  const session = await exigerPermission("rapport.lire");

  const rapports = [
    {
      titre: "Rapport projets",
      description:
        "Marge prévue contre marge réelle, carnet en cours, avancement et répartition par métier et par statut.",
      href: "/rapports/projets",
      icone: FolderKanban,
      disponible: peut(session, "projet.lire"),
    },
    {
      titre: "Rapport financier",
      description:
        "CA facturé, encaissé et dépenses par mois, trésorerie et créances par ancienneté.",
      href: "/rapports/finances",
      icone: Wallet,
      disponible: peut(session, "facture.lire") && peut(session, "mouvement.lire"),
    },
    {
      titre: "Rapport commercial",
      description:
        "Entonnoir devis → commande → facture, taux de conversion et chiffre d'affaires par client.",
      href: "/rapports/commercial",
      icone: Handshake,
      disponible: peut(session, "devis.lire"),
    },
  ];

  return (
    <>
      <EnTetePage
        titre="Rapports"
        description="Tableaux de bord analytiques consolidés. Les montants réels proviennent de la facturation, des encaissements et des dépenses imputées."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rapports.map((r) => {
          const Icone = r.icone;
          const corps = (
            <Carte
              className={
                r.disponible
                  ? "group h-full p-5 transition-colors hover:border-[var(--bordure-forte)] hover:bg-[var(--surface-survol)]"
                  : "h-full p-5 opacity-60"
              }
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-doux)] text-[var(--accent-contraste)]">
                  <Icone className="size-5" aria-hidden />
                </span>
                {r.disponible ? (
                  <ArrowRight className="size-4 text-[var(--texte-faible)] transition-transform group-hover:translate-x-0.5" aria-hidden />
                ) : (
                  <Badge ton="neutre">À venir</Badge>
                )}
              </div>
              <h2 className="mt-3 text-[15px] font-semibold text-[var(--texte)]">{r.titre}</h2>
              <p className="mt-1 text-[13px] leading-5 text-[var(--texte-doux)]">{r.description}</p>
            </Carte>
          );
          return r.disponible ? (
            <Link key={r.titre} href={r.href} className="block">
              {corps}
            </Link>
          ) : (
            <div key={r.titre}>{corps}</div>
          );
        })}
      </div>
    </>
  );
}
