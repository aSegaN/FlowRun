import type { Metadata } from "next";
import { Warehouse } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { stocksParArticleMagasin } from "@/lib/niveaux-stock";
import { LIBELLE_TYPE_MAGASIN } from "@/lib/stocks";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Badge } from "@/components/ui/badge";
import { BoutonExport } from "@/components/bouton-export";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsStocks } from "../onglets";
import { PanneauMagasin } from "./panneau";

export const metadata: Metadata = { title: "Magasins" };
export const dynamic = "force-dynamic";

export default async function PageMagasins() {
  const session = await exigerPermission("article.lire");
  const [magasins, stocks] = await Promise.all([
    prisma.magasin.findMany({ where: { archiveLe: null }, orderBy: { libelle: "asc" } }),
    stocksParArticleMagasin(),
  ]);

  // Nombre de références avec stock > 0 par magasin.
  const refsParMagasin = new Map<string, number>();
  for (const [cle, q] of stocks) {
    if (q <= 0) continue;
    const magasinId = cle.split("|")[1]!;
    refsParMagasin.set(magasinId, (refsParMagasin.get(magasinId) ?? 0) + 1);
  }

  return (
    <>
      <EnTetePage
        titre="Stocks"
        description="Dépôts, véhicules et stocks de chantier."
        fil={[{ libelle: "Stocks" }, { libelle: "Magasins" }]}
        actions={<BoutonExport entite="magasins" />}
      />
      <OngletsStocks actif="magasins" session={session} />

      {peut(session, "article.creer") && <PanneauMagasin />}

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Magasin</CelluleTete>
              <CelluleTete>Type</CelluleTete>
              <CelluleTete>Emplacement</CelluleTete>
              <CelluleTete aligneADroite>Références en stock</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {magasins.length === 0 ? (
              <LigneVide colonnes={4}>
                <EtatVide icone={<Warehouse className="size-5" />} titre="Aucun magasin" description="Créez un dépôt, un véhicule ou un stock de chantier." />
              </LigneVide>
            ) : (
              magasins.map((m) => (
                <LigneTableau key={m.id}>
                  <Cellule>
                    <span className="block font-medium text-[var(--texte)]">{m.libelle}</span>
                    <CodePiece className="mt-0.5">{m.code}</CodePiece>
                  </Cellule>
                  <Cellule><Badge ton="neutre">{LIBELLE_TYPE_MAGASIN[m.type] ?? m.type}</Badge></Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{m.adresse ?? "—"}</Cellule>
                  <Cellule aligneADroite className="tabulaire text-[var(--texte-doux)]">{refsParMagasin.get(m.id) ?? 0}</Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
