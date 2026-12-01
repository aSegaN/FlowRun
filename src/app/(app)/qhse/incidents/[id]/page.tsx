import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { nomsCollaborateurs, nomsSites, nomsProjets } from "@/lib/noms";
import {
  LIBELLE_NATURE_INCIDENT, LIBELLE_GRAVITE_INCIDENT, LIBELLE_STATUT_INCIDENT,
  LIBELLE_STATUT_ACTION, actionEnRetard,
} from "@/lib/qhse";
import { formatDate } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Historique } from "@/components/historique";
import { StatutIncident, StatutAction, PanneauAction } from "../../composants";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const i = await prisma.incident.findUnique({ where: { id }, select: { numero: true } });
  return { title: i?.numero ?? "Incident" };
}

export default async function PageIncidentDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("incident.lire");
  const { id } = await params;

  const incident = await prisma.incident.findUnique({
    where: { id },
    include: { actions: { orderBy: { creeLe: "asc" } } },
  });
  if (!incident) notFound();

  const [sites, projets, collabNoms, collaborateurs] = await Promise.all([
    nomsSites([incident.siteId]),
    nomsProjets([incident.projetId]),
    nomsCollaborateurs([incident.collaborateurId, ...incident.actions.map((a) => a.responsableId)]),
    peut(session, "action_corrective.creer")
      ? prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } })
      : Promise.resolve([]),
  ]);

  const peutStatuer = peut(session, "incident.modifier");

  return (
    <>
      <EnTetePage
        titre={`Incident ${incident.numero}`}
        description={incident.titre}
        badge={
          <>
            <BadgeStatut statut={incident.statut} libelle={LIBELLE_STATUT_INCIDENT[incident.statut]} />
            <Badge ton={incident.gravite === "MINEURE" ? "neutre" : incident.gravite === "MODEREE" ? "attention" : "danger"}>
              {LIBELLE_GRAVITE_INCIDENT[incident.gravite]}
            </Badge>
            {incident.avecArret && <Badge ton="danger">Avec arrêt</Badge>}
          </>
        }
        fil={[{ libelle: "QHSE" }, { libelle: "Incidents", href: "/qhse/incidents" }, { libelle: incident.numero }]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Carte>
            <EnTeteCarte titre="Description des faits" />
            <CorpsCarte className="space-y-4">
              <p className="text-[13.5px] leading-6 whitespace-pre-line text-[var(--texte)]">{incident.description}</p>
              {incident.mesuresImmediates && (
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">Mesures immédiates</p>
                  <p className="mt-1 text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">{incident.mesuresImmediates}</p>
                </div>
              )}
            </CorpsCarte>
          </Carte>

          <Carte>
            <EnTeteCarte
              titre={`Plan d'actions (${incident.actions.length})`}
              description="Actions correctives pour traiter la cause et éviter la récidive."
              action={peut(session, "action_corrective.creer") ? <PanneauAction incidentId={incident.id} collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))} /> : undefined}
            />
            {incident.actions.length === 0 ? (
              <CorpsCarte><p className="text-[13px] text-[var(--texte-doux)]">Aucune action corrective pour l'instant.</p></CorpsCarte>
            ) : (
              <ul className="divide-y divide-[var(--bordure)]">
                {incident.actions.map((a) => {
                  const retard = actionEnRetard(a.dateEcheance, a.statut);
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-medium text-[var(--texte)]">{a.libelle}</span>
                        <span className="block text-[12px] text-[var(--texte-faible)]">
                          <CodePiece>{a.numero}</CodePiece>
                          {a.responsableId ? ` · ${collabNoms.get(a.responsableId) ?? "—"}` : ""}
                          {a.dateEcheance ? ` · échéance ${formatDate(a.dateEcheance)}` : ""}
                          {retard && " · en retard"}
                        </span>
                      </span>
                      <span className="shrink-0">
                        {peut(session, "action_corrective.modifier") ? (
                          <StatutAction id={a.id} statut={a.statut} />
                        ) : (
                          <Badge ton="neutre">{LIBELLE_STATUT_ACTION[a.statut]}</Badge>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Carte>
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Suivi" />
            <CorpsCarte className="space-y-4">
              {peutStatuer ? (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">Statut</p>
                  <StatutIncident id={incident.id} statut={incident.statut} />
                </div>
              ) : null}
              <ListeDonnees className="grid-cols-1 sm:grid-cols-1 lg:grid-cols-1">
                <Donnee libelle="Nature">{LIBELLE_NATURE_INCIDENT[incident.nature]}</Donnee>
                <Donnee libelle="Date">{formatDate(incident.date)}</Donnee>
                <Donnee libelle="Site">
                  {incident.siteId ? <Link href={`/sites/${incident.siteId}`} className="text-[var(--accent)] hover:underline">{sites.get(incident.siteId)}</Link> : null}
                </Donnee>
                <Donnee libelle="Projet">
                  {incident.projetId ? <Link href={`/projets/${incident.projetId}`} className="text-[var(--accent)] hover:underline">{projets.get(incident.projetId)}</Link> : null}
                </Donnee>
                <Donnee libelle="Personne impliquée">
                  {incident.collaborateurId ? (collabNoms.get(incident.collaborateurId) ?? null) : null}
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <Historique entite="Incident" entiteId={incident.id} />
        </div>
      </div>
    </>
  );
}
