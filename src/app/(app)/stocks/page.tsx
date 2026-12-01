import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PackageX } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerModule, peut } from "@/lib/autorisation";
import { lireSession } from "@/lib/session";
import { stocksParArticle } from "@/lib/niveaux-stock";
import { sousLeSeuil, valoriser } from "@/lib/stocks";
import { formatMontant, formatMontantCompact, formatNombre } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur } from "@/components/ui/tuile";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { OngletsStocks } from "./onglets";

export const metadata: Metadata = { title: "Stocks" };
export const dynamic = "force-dynamic";

export default async function PageStocks() {
  await exigerModule("stocks");
  const session = await lireSession();
  if (!session) return null;

  const [articles, stocks, nbMagasins] = await Promise.all([
    prisma.article.findMany({ where: { archiveLe: null } }),
    stocksParArticle(),
    prisma.magasin.count({ where: { archiveLe: null } }),
  ]);

  const valeurTotale = articles.reduce((s, a) => s + valoriser(stocks.get(a.id) ?? 0, a.prixMoyen), 0);
  const enAlerte = articles.filter((a) => sousLeSeuil(stocks.get(a.id) ?? 0, a.stockMini));

  return (
    <>
      <EnTetePage titre="Stocks et équipements" description="Articles, magasins, valorisation et alertes d'approvisionnement." fil={[{ libelle: "Stocks" }]} />
      <OngletsStocks actif="apercu" session={session} />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Articles référencés" valeur={articles.length} icone="Package" href="/stocks/articles" />
        <TuileIndicateur libelle="Valeur du stock" valeur={formatMontantCompact(valeurTotale)} unite="F CFA" icone="Boxes" ton="marque" />
        <TuileIndicateur libelle="Magasins" valeur={nbMagasins} icone="Warehouse" href="/stocks/magasins" />
        <TuileIndicateur libelle="Articles sous le seuil" valeur={enAlerte.length} icone="PackageX" ton={enAlerte.length > 0 ? "danger" : "succes"} />
      </section>

      <Carte>
        <EnTeteCarte
          titre="Alertes d'approvisionnement"
          description="Articles dont le stock a atteint ou franchi le seuil minimum."
          action={<Link href="/stocks/articles"><Bouton variante="discret" taille="sm">Tous les articles<ArrowRight className="size-3.5" aria-hidden /></Bouton></Link>}
        />
        {enAlerte.length === 0 ? (
          <CorpsCarte><p className="py-6 text-center text-[13px] text-[var(--texte-doux)]">Aucun article sous le seuil. Les stocks sont suffisants.</p></CorpsCarte>
        ) : (
          <ul className="divide-y divide-[var(--bordure)]">
            {enAlerte.map((a) => {
              const stock = stocks.get(a.id) ?? 0;
              return (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">{a.libelle}</span>
                    <span className="block text-[12px] text-[var(--texte-faible)]"><CodePiece>{a.code}</CodePiece></span>
                  </span>
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Badge ton="danger"><PackageX className="size-3" aria-hidden />Seuil atteint</Badge>
                    <span className="tabulaire text-[13px] text-[var(--texte-doux)]">
                      {formatNombre(stock)} / {formatNombre(a.stockMini)} {a.unite}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Carte>

      <p className="mt-6 text-[12px] leading-5 text-[var(--texte-faible)]">
        Valorisation au prix moyen pondéré. La sortie de stock vers un projet est tracée pour mémoire ;
        conformément au choix retenu, elle n&apos;est pas convertie automatiquement en coût de projet.
      </p>
    </>
  );
}
