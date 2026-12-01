import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { nomsCollaborateurs } from "@/lib/noms";
import { LIBELLE_STATUT_OT } from "@/lib/operations";
import { formatDate, formatNombre } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { BadgeStatut } from "@/components/ui/badge";
import { Historique } from "@/components/historique";
import { ActionsOT } from "./actions-ot";
import { JournalActivitesOT } from "./journal-activites";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const o = await prisma.ordreTravail.findUnique({ where: { id }, select: { numero: true } });
  return { title: o?.numero ?? "Ordre de travail" };
}

export default async function PageOTDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("ordre_travail.lire");
  const { id } = await params;

  const ot = await prisma.ordreTravail.findUnique({
    where: { id },
    include: {
      projet: { select: { id: true, nom: true, code: true } },
      site: { select: { id: true, nom: true } },
      activites: { orderBy: [{ date: "desc" }, { creeLe: "desc" }] },
    },
  });
  if (!ot) notFound();

  const noms = await nomsCollaborateurs([ot.responsableId, ...ot.activites.map((a) => a.intervenantId)]);

  const peutModifier = peut(session, "ordre_travail.modifier");
  const verrouille = ["CLOTURE", "ANNULE"].includes(ot.statut);
  // Liste des intervenants pour la saisie des activités (uniquement si on peut éditer).
  const intervenants = peutModifier && !verrouille
    ? (await prisma.collaborateur.findMany({
        where: { actif: true, archiveLe: null },
        select: { id: true, nom: true, prenom: true },
        orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      })).map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))
    : [];

  const activitesVue = ot.activites.map((a) => ({
    id: a.id,
    date: a.date,
    type: a.type,
    libelle: a.libelle,
    description: a.description,
    intervenant: a.intervenantId ? noms.get(a.intervenantId) ?? null : null,
    duree: a.duree,
  }));

  return (
    <>
      <EnTetePage
        titre={`Ordre de travail ${ot.numero}`}
        description={ot.objet}
        badge={<BadgeStatut statut={ot.statut} libelle={LIBELLE_STATUT_OT[ot.statut]} />}
        fil={[
          { libelle: "Ordres de travail", href: "/ordres-travail" },
          { libelle: ot.numero },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {peut(session, "ordre_travail.modifier") && !["CLOTURE", "ANNULE"].includes(ot.statut) && (
            <Carte>
              <EnTeteCarte titre="Suivi de l'intervention" />
              <CorpsCarte>
                <ActionsOT id={ot.id} statut={ot.statut} />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre="Travaux à réaliser" />
            <CorpsCarte>
              <p className="text-[13.5px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                {ot.description ?? "Aucune description."}
              </p>
            </CorpsCarte>
          </Carte>

          <JournalActivitesOT
            otId={ot.id}
            activites={activitesVue}
            intervenants={intervenants}
            peutModifier={peutModifier}
            verrouille={verrouille}
          />

          {ot.compteRendu && (
            <Carte>
              <EnTeteCarte titre="Rapport d'intervention" description={ot.dateRealisation ? `Réalisé le ${formatDate(ot.dateRealisation)}` : undefined} />
              <CorpsCarte>
                <p className="text-[13.5px] leading-6 whitespace-pre-line text-[var(--texte)]">{ot.compteRendu}</p>
                {ot.heuresPassees !== null && (
                  <p className="mt-3 text-[12.5px] text-[var(--texte-faible)]">
                    Temps passé : <span className="font-medium text-[var(--texte)]">{formatNombre(ot.heuresPassees)} h</span>
                  </p>
                )}
              </CorpsCarte>
            </Carte>
          )}
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Informations" />
            <CorpsCarte>
              <ListeDonnees className="grid-cols-1 sm:grid-cols-1 lg:grid-cols-1">
                <Donnee libelle="Projet">
                  <Link href={`/projets/${ot.projet.id}`} className="text-[var(--accent)] hover:underline">{ot.projet.nom}</Link>
                  <CodePiece className="ml-2">{ot.projet.code}</CodePiece>
                </Donnee>
                <Donnee libelle="Site">
                  {ot.site ? <Link href={`/sites/${ot.site.id}`} className="text-[var(--accent)] hover:underline">{ot.site.nom}</Link> : null}
                </Donnee>
                <Donnee libelle="Intervenant">{ot.responsableId ? noms.get(ot.responsableId) : null}</Donnee>
                <Donnee libelle="Date planifiée">{formatDate(ot.datePlanifiee)}</Donnee>
                <Donnee libelle="Date de réalisation">{formatDate(ot.dateRealisation)}</Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <Historique entite="OrdreTravail" entiteId={ot.id} />
        </div>
      </div>
    </>
  );
}
