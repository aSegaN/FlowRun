import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { formatDate, formatNombre } from "@/lib/utils";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { requeteTemps } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { BoutonExport } from "@/components/bouton-export";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau, CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { OngletsRh } from "../onglets";
import { PanneauSaisieTemps, BoutonSupprimerTemps } from "./panneau";

export const metadata: Metadata = { title: "Feuilles de temps" };
export const dynamic = "force-dynamic";

export default async function PageTemps({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("feuille_temps.lire");
  const parametres = await searchParams;
  const { where } = requeteTemps(parametres);

  const [lignes, totalAgg, collaborateurs, projets] = await Promise.all([
    prisma.feuilleTemps.findMany({
      where, orderBy: { date: "desc" }, take: 100,
      include: { collaborateur: { select: { nom: true, prenom: true } }, projet: { select: { nom: true } } },
    }),
    prisma.feuilleTemps.aggregate({ where, _sum: { duree: true } }),
    prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } }),
    prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { creeLe: "desc" } }),
  ]);

  const peutSupprimer = peut(session, "feuille_temps.annuler");

  return (
    <>
      <EnTetePage titre="Ressources humaines" description="Suivi du temps passé par projet — un outil de charge, sans valorisation au coût horaire." fil={[{ libelle: "RH" }, { libelle: "Feuilles de temps" }]} actions={<BoutonExport entite="temps" />} />
      <OngletsRh actif="temps" session={session} />

      {peut(session, "feuille_temps.creer") && (
        <PanneauSaisieTemps
          collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))}
          projets={projets}
        />
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Total affiché" valeur={formatNombre(totalAgg._sum.duree ?? 0)} unite="jours" icone="Clock" />
      </div>

      <BarreFiltres>
        <FiltreListe nom="collab" libelle="Collaborateur" options={collaborateurs.map((c) => ({ valeur: c.id, libelle: `${c.prenom} ${c.nom}` }))} />
        <FiltreListe nom="projet" libelle="Projet" options={projets.map((p) => ({ valeur: p.id, libelle: p.nom }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Date</CelluleTete>
              <CelluleTete>Collaborateur</CelluleTete>
              <CelluleTete>Projet</CelluleTete>
              <CelluleTete>Activité</CelluleTete>
              <CelluleTete aligneADroite>Durée</CelluleTete>
              {peutSupprimer && <CelluleTete aligneADroite></CelluleTete>}
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {lignes.length === 0 ? (
              <LigneVide colonnes={peutSupprimer ? 6 : 5}>
                <EtatVide titre={filtresActifs(parametres) ? "Aucune saisie ne correspond" : "Aucune saisie de temps"} description="Enregistrez le temps passé par chacun sur les projets." />
              </LigneVide>
            ) : (
              lignes.map((l) => (
                <LigneTableau key={l.id}>
                  <Cellule className="whitespace-nowrap text-[var(--texte-doux)]">{formatDate(l.date)}</Cellule>
                  <Cellule className="text-[var(--texte)]">{l.collaborateur.prenom} {l.collaborateur.nom}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{l.projet?.nom ?? "Hors projet"}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{l.activite ?? "—"}</Cellule>
                  <Cellule aligneADroite className="tabulaire font-medium">{formatNombre(l.duree)} j</Cellule>
                  {peutSupprimer && <Cellule aligneADroite><BoutonSupprimerTemps id={l.id} /></Cellule>}
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>

      <p className="mt-4 text-[12px] leading-5 text-[var(--texte-faible)]">
        Le temps saisi mesure la charge et la répartition par projet. Conformément au choix retenu,
        il n&apos;est pas converti en coût : la rentabilité d&apos;un projet s&apos;appuie sur ses
        dépenses et factures fournisseurs.{" "}
        {projets.length > 0 && <Link href="/finances" className="text-[var(--accent)] hover:underline">Voir le pilotage financier</Link>}
      </p>
    </>
  );
}
