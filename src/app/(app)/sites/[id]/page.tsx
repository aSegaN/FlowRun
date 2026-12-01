import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, ExternalLink, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_TYPE_SITE, LIBELLE_STATUT_PROJET, LIBELLE_ETAT_EQUIPEMENT } from "@/lib/validation";
import { formatDate } from "@/lib/utils";
import { EnTetePage, CodePiece, EtatVide } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Historique } from "@/components/historique";
import { basculerArchivageSite } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const site = await prisma.site.findUnique({ where: { id }, select: { nom: true } });
  return { title: site?.nom ?? "Site" };
}

export default async function PageSiteDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("site.lire");
  const { id } = await params;

  const site = await prisma.site.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, raisonSociale: true, code: true } },
      equipements: { where: { archiveLe: null }, orderBy: { libelle: "asc" } },
      projetSites: {
        include: { projet: { select: { id: true, code: true, nom: true, statut: true } } },
      },
      documents: { where: { archiveLe: null }, orderBy: { creeLe: "desc" }, take: 8 },
    },
  });
  if (!site) notFound();

  const archive = site.archiveLe !== null;
  const coordonnees = site.latitude !== null && site.longitude !== null;

  return (
    <>
      <EnTetePage
        titre={site.nom}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CodePiece>{site.code}</CodePiece>
            <Badge ton="neutre">{LIBELLE_TYPE_SITE[site.type] ?? site.type}</Badge>
            {site.client && (
              <Link href={`/tiers/${site.client.id}`} className="text-[var(--accent)] hover:underline">
                {site.client.raisonSociale}
              </Link>
            )}
          </span>
        }
        badge={archive ? <Badge ton="danger">Archive</Badge> : undefined}
        fil={[{ libelle: "Sites", href: "/sites" }, { libelle: site.nom }]}
        actions={
          <>
            {peut(session, "site.modifier") && !archive && (
              <Link href={`/sites/${site.id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
            {peut(session, "site.annuler") && (
              <form action={basculerArchivageSite.bind(null, site.id)}>
                <Bouton type="submit" variante={archive ? "secondaire" : "discret"}>
                  {archive ? (
                    <>
                      <ArchiveRestore className="size-3.5" aria-hidden />
                      Reactiver
                    </>
                  ) : (
                    <>
                      <Archive className="size-3.5" aria-hidden />
                      Archiver
                    </>
                  )}
                </Bouton>
              </form>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Carte>
            <EnTeteCarte titre="Localisation et accès" />
            <CorpsCarte>
              <ListeDonnees>
                <Donnee libelle="Adresse" pleineLargeur>
                  {[site.adresse, site.ville, site.region].filter(Boolean).join(", ") || null}
                </Donnee>
                <Donnee libelle="Coordonnees GPS">
                  {coordonnees ? (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${site.latitude}&mlon=${site.longitude}#map=16/${site.latitude}/${site.longitude}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                    >
                      {site.latitude?.toFixed(5)}, {site.longitude?.toFixed(5)}
                      <ExternalLink className="size-3" aria-hidden />
                    </a>
                  ) : null}
                </Donnee>
                <Donnee libelle="Créé le">{formatDate(site.creeLe)}</Donnee>
                <Donnee libelle="Consignes d'accès" pleineLargeur>
                  {site.acces ? (
                    <span className="whitespace-pre-line">{site.acces}</span>
                  ) : null}
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          {peut(session, "projet.lire") && (
            <Carte>
              <EnTeteCarte
                titre="Projets intervenant sur ce site"
                description="Chaque ligne porte son propre statut d'avancement sur le site."
              />
              {site.projetSites.length === 0 ? (
                <CorpsCarte>
                  <EtatVide titre="Aucun projet rattache a ce site" />
                </CorpsCarte>
              ) : (
                <ul className="divide-y divide-[var(--bordure)]">
                  {site.projetSites.map((ps) => (
                    <li key={ps.id}>
                      <Link
                        href={`/projets/${ps.projet.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">
                            {ps.projet.nom}
                          </span>
                          <span className="block text-[12px] text-[var(--texte-faible)]">
                            {ps.projet.code} · projet {LIBELLE_STATUT_PROJET[ps.projet.statut]?.toLowerCase()}
                          </span>
                        </span>
                        <BadgeStatut statut={ps.statut} libelle={ps.statut.replace(/_/g, " ").toLowerCase()} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Carte>
          )}

          {peut(session, "equipement.lire") && site.equipements.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Équipements affectes" />
              <ul className="divide-y divide-[var(--bordure)]">
                {site.equipements.map((e) => (
                  <li key={e.id}>
                    <Link
                      href={`/equipements/${e.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">
                          {e.libelle}
                        </span>
                        <span className="block text-[12px] text-[var(--texte-faible)]">{e.code}</span>
                      </span>
                      <BadgeStatut statut={e.etat} libelle={LIBELLE_ETAT_EQUIPEMENT[e.etat]} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Carte>
          )}
        </div>

        <div className="space-y-4">
          {site.notes && (
            <Carte>
              <EnTeteCarte titre="Notes" />
              <CorpsCarte>
                <p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                  {site.notes}
                </p>
              </CorpsCarte>
            </Carte>
          )}

          {peut(session, "document.lire") && site.documents.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Documents" />
              <ul className="divide-y divide-[var(--bordure)]">
                {site.documents.map((d) => (
                  <li key={d.id} className="px-5 py-2.5">
                    <a
                      href={`/api/documents/${d.id}`}
                      className="block truncate text-[13px] text-[var(--accent)] hover:underline"
                    >
                      {d.nom}
                    </a>
                    <p className="text-[11.5px] text-[var(--texte-faible)]">{formatDate(d.creeLe)}</p>
                  </li>
                ))}
              </ul>
            </Carte>
          )}

          <Historique entite="Site" entiteId={site.id} />
        </div>
      </div>
    </>
  );
}
