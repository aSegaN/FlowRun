import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { nomsSites } from "@/lib/noms";
import { requeteIncidents } from "@/lib/exports/requetes";
import {
  NATURES_INCIDENT, LIBELLE_NATURE_INCIDENT, GRAVITES_INCIDENT, LIBELLE_GRAVITE_INCIDENT,
  STATUTS_INCIDENT, LIBELLE_STATUT_INCIDENT,
} from "@/lib/qhse";
import { formatDate } from "@/lib/utils";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsQhse } from "../onglets";

export const metadata: Metadata = { title: "Incidents" };
export const dynamic = "force-dynamic";

const TON_GRAVITE: Record<string, "neutre" | "attention" | "danger"> = {
  MINEURE: "neutre", MODEREE: "attention", GRAVE: "danger", CRITIQUE: "danger",
};

export default async function PageIncidents({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("incident.lire");
  const parametres = await searchParams;
  const { where } = requeteIncidents(parametres);

  const incidents = await prisma.incident.findMany({ where, orderBy: { date: "desc" }, take: 100 });
  const sites = await nomsSites(incidents.map((i) => i.siteId));

  return (
    <>
      <EnTetePage
        titre="QHSE"
        description="Accidents, presqu'accidents, situations dangereuses et non-conformités."
        fil={[{ libelle: "QHSE" }, { libelle: "Incidents" }]}
        actions={
          <>
            <BoutonExport entite="incidents" />
            {peut(session, "incident.creer") && (
              <Link href="/qhse/incidents/nouveau"><Bouton><Plus className="size-4" aria-hidden />Déclarer un incident</Bouton></Link>
            )}
          </>
        }
      />
      <OngletsQhse actif="incidents" session={session} />

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, titre…" />
        <FiltreListe nom="nature" libelle="Nature" options={NATURES_INCIDENT.map((n) => ({ valeur: n, libelle: LIBELLE_NATURE_INCIDENT[n]! }))} />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_INCIDENT.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_INCIDENT[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Incident</CelluleTete>
              <CelluleTete>Nature</CelluleTete>
              <CelluleTete>Gravité</CelluleTete>
              <CelluleTete>Site</CelluleTete>
              <CelluleTete>Date</CelluleTete>
              <CelluleTete>Statut</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {incidents.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide icone={<ShieldAlert className="size-5" />} titre={filtresActifs(parametres) ? "Aucun incident ne correspond" : "Aucun incident"} description="Déclarez les événements HSE pour en assurer le suivi et l'analyse." />
              </LigneVide>
            ) : (
              incidents.map((i) => (
                <LigneTableau key={i.id} interactive>
                  <Cellule>
                    <Link href={`/qhse/incidents/${i.id}`} className="group block">
                      <CodePiece>{i.numero}</CodePiece>
                      <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)] group-hover:text-[var(--accent)]">
                        {i.titre}{i.avecArret ? " · avec arrêt" : ""}
                      </span>
                    </Link>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{LIBELLE_NATURE_INCIDENT[i.nature]}</Cellule>
                  <Cellule><Badge ton={TON_GRAVITE[i.gravite] ?? "neutre"}>{LIBELLE_GRAVITE_INCIDENT[i.gravite]}</Badge></Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{i.siteId ? (sites.get(i.siteId) ?? "—") : "—"}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(i.date)}</Cellule>
                  <Cellule><BadgeStatut statut={i.statut} libelle={LIBELLE_STATUT_INCIDENT[i.statut]} /></Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
