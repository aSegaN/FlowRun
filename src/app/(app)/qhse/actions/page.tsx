import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { nomsCollaborateurs } from "@/lib/noms";
import { STATUTS_ACTION, LIBELLE_STATUT_ACTION, actionEnRetard } from "@/lib/qhse";
import { formatDate } from "@/lib/utils";
import { lireParametre, filtresActifs, type ParametresListe } from "@/lib/liste";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Badge } from "@/components/ui/badge";
import { BarreFiltres, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsQhse } from "../onglets";
import { StatutAction } from "../composants";

export const metadata: Metadata = { title: "Plans d'actions" };
export const dynamic = "force-dynamic";

export default async function PageActionsQhse({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("action_corrective.lire");
  const parametres = await searchParams;
  const statut = lireParametre(parametres, "statut");

  const where: Prisma.ActionCorrectiveWhereInput = { ...(statut ? { statut } : {}) };

  const actions = await prisma.actionCorrective.findMany({
    where, orderBy: [{ dateEcheance: "asc" }, { creeLe: "desc" }], take: 100,
    include: { incident: { select: { id: true, numero: true } }, risque: { select: { numero: true } } },
  });
  const noms = await nomsCollaborateurs(actions.map((a) => a.responsableId));
  const peutModifier = peut(session, "action_corrective.modifier");
  const maintenant = new Date();

  return (
    <>
      <EnTetePage titre="QHSE" description="Toutes les actions correctives, échéances les plus proches en tête." fil={[{ libelle: "QHSE" }, { libelle: "Plans d'actions" }]} />
      <OngletsQhse actif="actions" session={session} />

      <BarreFiltres>
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_ACTION.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_ACTION[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Action</CelluleTete>
              <CelluleTete>Origine</CelluleTete>
              <CelluleTete>Responsable</CelluleTete>
              <CelluleTete>Échéance</CelluleTete>
              <CelluleTete>Statut</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {actions.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide icone={<ClipboardList className="size-5" />} titre={filtresActifs(parametres) ? "Aucune action ne correspond" : "Aucune action corrective"} description="Les actions correctives naissent des incidents et des risques." />
              </LigneVide>
            ) : (
              actions.map((a) => {
                const retard = actionEnRetard(a.dateEcheance, a.statut, maintenant);
                return (
                  <LigneTableau key={a.id}>
                    <Cellule>
                      <span className="block text-[13.5px] font-medium text-[var(--texte)]">{a.libelle}</span>
                      <CodePiece className="mt-0.5">{a.numero}</CodePiece>
                    </Cellule>
                    <Cellule className="text-[12.5px] text-[var(--texte-doux)]">
                      {a.incident ? (
                        <Link href={`/qhse/incidents/${a.incident.id}`} className="hover:text-[var(--accent)]">{a.incident.numero}</Link>
                      ) : a.risque ? a.risque.numero : "—"}
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{a.responsableId ? (noms.get(a.responsableId) ?? "—") : "—"}</Cellule>
                    <Cellule>
                      <span className={retard ? "text-[var(--danger-texte)]" : "text-[var(--texte-doux)]"}>
                        {formatDate(a.dateEcheance)}{retard ? " · en retard" : ""}
                      </span>
                    </Cellule>
                    <Cellule>
                      {peutModifier ? <StatutAction id={a.id} statut={a.statut} /> : <Badge ton="neutre">{LIBELLE_STATUT_ACTION[a.statut]}</Badge>}
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
