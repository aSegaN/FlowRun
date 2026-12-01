import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_TYPE_ABSENCE, LIBELLE_STATUT_ABSENCE, STATUTS_ABSENCE } from "@/lib/rh";
import { formatDate } from "@/lib/utils";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { requeteAbsences } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, Avatar } from "@/components/ui/divers";
import { BoutonExport } from "@/components/bouton-export";
import { BadgeStatut } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsRh } from "../onglets";
import { PanneauDemandeAbsence, ActionsAbsence } from "./panneau";

export const metadata: Metadata = { title: "Absences et congés" };
export const dynamic = "force-dynamic";

export default async function PageAbsences({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("absence.lire");
  const parametres = await searchParams;
  const { where } = requeteAbsences(parametres);

  const [absences, collaborateurs] = await Promise.all([
    prisma.absence.findMany({
      where, orderBy: { creeLe: "desc" }, take: 100,
      include: { collaborateur: { select: { nom: true, prenom: true } } },
    }),
    peut(session, "absence.creer")
      ? prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } })
      : Promise.resolve([]),
  ]);

  const peutValider = peut(session, "absence.valider");

  return (
    <>
      <EnTetePage titre="Ressources humaines" description="Demandes d'absence et de congés, avec circuit d'approbation." fil={[{ libelle: "RH" }, { libelle: "Absences" }]} actions={<BoutonExport entite="absences" />} />
      <OngletsRh actif="absences" session={session} />

      {peut(session, "absence.creer") && <PanneauDemandeAbsence collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))} />}

      <BarreFiltres>
        <ChampRecherche placeholder="Nom du collaborateur…" />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_ABSENCE.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_ABSENCE[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Collaborateur</CelluleTete>
              <CelluleTete>Type</CelluleTete>
              <CelluleTete>Période</CelluleTete>
              <CelluleTete aligneADroite>Jours</CelluleTete>
              <CelluleTete>Statut</CelluleTete>
              {peutValider && <CelluleTete aligneADroite>Action</CelluleTete>}
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {absences.length === 0 ? (
              <LigneVide colonnes={peutValider ? 6 : 5}>
                <EtatVide titre={filtresActifs(parametres) ? "Aucune absence ne correspond" : "Aucune absence"} description="Les demandes d'absence et de congés apparaissent ici." />
              </LigneVide>
            ) : (
              absences.map((a) => (
                <LigneTableau key={a.id}>
                  <Cellule>
                    <span className="flex items-center gap-2.5">
                      <Avatar prenom={a.collaborateur.prenom} nom={a.collaborateur.nom} taille="sm" />
                      <span className="text-[13.5px] font-medium text-[var(--texte)]">{a.collaborateur.prenom} {a.collaborateur.nom}</span>
                    </span>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{LIBELLE_TYPE_ABSENCE[a.type] ?? a.type}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(a.dateDebut)} → {formatDate(a.dateFin)}</Cellule>
                  <Cellule aligneADroite className="tabulaire">{a.nbJours}</Cellule>
                  <Cellule><BadgeStatut statut={a.statut} libelle={LIBELLE_STATUT_ABSENCE[a.statut]} /></Cellule>
                  {peutValider && (
                    <Cellule aligneADroite>
                      {a.statut === "DEMANDEE" ? <ActionsAbsence id={a.id} /> : <span className="text-[12px] text-[var(--texte-faible)]">—</span>}
                    </Cellule>
                  )}
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
