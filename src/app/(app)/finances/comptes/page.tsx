import type { Metadata } from "next";
import { Landmark } from "lucide-react";
import { exigerPermission, peut } from "@/lib/autorisation";
import { soldesComptes } from "@/lib/tresorerie";
import { formatMontant } from "@/lib/utils";
import { LIBELLE_TYPE_COMPTE } from "@/lib/validation-ventes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Badge } from "@/components/ui/badge";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { PanneauCompte } from "./panneau";

export const metadata: Metadata = { title: "Comptes de trésorerie" };
export const dynamic = "force-dynamic";

export default async function PageComptes() {
  const session = await exigerPermission("compte.lire");
  const comptes = await soldesComptes();
  const peutCreer = peut(session, "compte.creer");

  return (
    <>
      <EnTetePage
        titre="Comptes de trésorerie"
        description="Banques, caisses et comptes mobile money. Le solde se calcule depuis le solde initial et les mouvements."
        fil={[{ libelle: "Finances" }, { libelle: "Trésorerie", href: "/finances/tresorerie" }, { libelle: "Comptes" }]}
      />

      {peutCreer && <PanneauCompte />}

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Compte</CelluleTete>
              <CelluleTete>Type</CelluleTete>
              <CelluleTete aligneADroite>Solde initial</CelluleTete>
              <CelluleTete aligneADroite>Entrées</CelluleTete>
              <CelluleTete aligneADroite>Sorties</CelluleTete>
              <CelluleTete aligneADroite>Solde actuel</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {comptes.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<Landmark className="size-5" />}
                  titre="Aucun compte"
                  description="Créez votre premier compte de trésorerie."
                />
              </LigneVide>
            ) : (
              comptes.map((c) => (
                <LigneTableau key={c.id}>
                  <Cellule>
                    <span className="block font-medium text-[var(--texte)]">{c.libelle}</span>
                    <CodePiece className="mt-0.5">{c.code}</CodePiece>
                  </Cellule>
                  <Cellule>
                    <Badge ton="neutre">{LIBELLE_TYPE_COMPTE[c.type]}</Badge>
                  </Cellule>
                  <Cellule aligneADroite className="text-[var(--texte-doux)]">
                    {formatMontant(c.soldeInitial, false)}
                  </Cellule>
                  <Cellule aligneADroite className="text-[var(--succes-texte)]">
                    {c.entrees > 0 ? `+ ${formatMontant(c.entrees, false)}` : "—"}
                  </Cellule>
                  <Cellule aligneADroite className="text-[var(--danger-texte)]">
                    {c.sorties > 0 ? `− ${formatMontant(c.sorties, false)}` : "—"}
                  </Cellule>
                  <Cellule aligneADroite className="font-semibold">
                    {formatMontant(c.solde, false)}
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
