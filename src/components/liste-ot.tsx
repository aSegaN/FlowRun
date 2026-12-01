import Link from "next/link";
import { Wrench } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { LIBELLE_STATUT_OT } from "@/lib/operations";
import { EtatVide, CodePiece } from "@/components/ui/divers";
import { BadgeStatut } from "@/components/ui/badge";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";

export type LigneOT = {
  id: string;
  numero: string;
  objet: string;
  statut: string;
  datePlanifiee: Date | null;
  dateRealisation: Date | null;
  projetNom?: string | null;
  siteNom: string | null;
  responsableNom: string | null;
};

/** Tableau d'ordres de travail, partagé entre la vue projet et la vue globale. */
export function ListeOT({ ots, avecProjet }: { ots: LigneOT[]; avecProjet?: boolean }) {
  if (ots.length === 0) {
    return (
      <CadreTableau>
        <EtatVide icone={<Wrench className="size-5" />} titre="Aucun ordre de travail" description="Les ordres de travail organisent les interventions sur le terrain." />
      </CadreTableau>
    );
  }
  return (
    <CadreTableau>
      <Tableau>
        <TeteTableau>
          <tr>
            <CelluleTete>Ordre</CelluleTete>
            {avecProjet && <CelluleTete>Projet</CelluleTete>}
            <CelluleTete>Site</CelluleTete>
            <CelluleTete>Intervenant</CelluleTete>
            <CelluleTete>Planifié</CelluleTete>
            <CelluleTete>Statut</CelluleTete>
          </tr>
        </TeteTableau>
        <CorpsTableau>
          {ots.length === 0 ? (
            <LigneVide colonnes={avecProjet ? 6 : 5}>—</LigneVide>
          ) : (
            ots.map((o) => (
              <LigneTableau key={o.id} interactive>
                <Cellule>
                  <Link href={`/ordres-travail/${o.id}`} className="group block">
                    <CodePiece>{o.numero}</CodePiece>
                    <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)] group-hover:text-[var(--accent)]">{o.objet}</span>
                  </Link>
                </Cellule>
                {avecProjet && <Cellule className="text-[var(--texte-doux)]">{o.projetNom ?? "—"}</Cellule>}
                <Cellule className="text-[var(--texte-doux)]">{o.siteNom ?? "—"}</Cellule>
                <Cellule className="text-[var(--texte-doux)]">{o.responsableNom ?? "—"}</Cellule>
                <Cellule className="text-[var(--texte-doux)]">{formatDate(o.datePlanifiee)}</Cellule>
                <Cellule><BadgeStatut statut={o.statut} libelle={LIBELLE_STATUT_OT[o.statut]} /></Cellule>
              </LigneTableau>
            ))
          )}
        </CorpsTableau>
      </Tableau>
    </CadreTableau>
  );
}
