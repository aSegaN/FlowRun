import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, MapPin, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_NATURE_TIERS, LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { formatMontant, formatDate, listeDepuisTexte } from "@/lib/utils";
import { EnTetePage, CodePiece, EtatVide } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Historique } from "@/components/historique";
import { PanneauContacts } from "./contacts";
import { basculerArchivageTiers } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const tiers = await prisma.tiers.findUnique({ where: { id }, select: { raisonSociale: true } });
  return { title: tiers?.raisonSociale ?? "Tiers" };
}

export default async function PageTiersDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("tiers.lire");
  const { id } = await params;

  const [tiers, societe] = await Promise.all([
    prisma.tiers.findUnique({
      where: { id },
      include: {
        contacts: { orderBy: [{ principal: "desc" }, { nom: "asc" }] },
        sites: { where: { archiveLe: null }, orderBy: { nom: "asc" } },
        projets: { where: { archiveLe: null }, orderBy: { creeLe: "desc" } },
        documents: { where: { archiveLe: null }, orderBy: { creeLe: "desc" }, take: 8 },
      },
    }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);

  if (!tiers) notFound();

  const natures = listeDepuisTexte(tiers.natures);
  const archive = tiers.archiveLe !== null;
  const carnet = tiers.projets
    .filter((p) => !["ANNULE", "CLOTURE"].includes(p.statut))
    .reduce((s, p) => s + p.budgetVente, 0);

  return (
    <>
      <EnTetePage
        titre={tiers.raisonSociale}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CodePiece>{tiers.code}</CodePiece>
            {natures.map((n) => (
              <Badge key={n} ton={n === "CLIENT" ? "marque" : "neutre"}>
                {LIBELLE_NATURE_TIERS[n] ?? n}
              </Badge>
            ))}
            {tiers.secteur && <span className="text-[var(--texte-faible)]">· {tiers.secteur}</span>}
          </span>
        }
        badge={archive ? <Badge ton="danger">Archive</Badge> : undefined}
        fil={[{ libelle: "Clients et fournisseurs", href: "/tiers" }, { libelle: tiers.raisonSociale }]}
        actions={
          <>
            {peut(session, "tiers.modifier") && !archive && (
              <Link href={`/tiers/${tiers.id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
            {peut(session, "tiers.annuler") && (
              <form action={basculerArchivageTiers.bind(null, tiers.id)}>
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

      {archive && (
        <div className="mb-5 rounded-[var(--radius-md)] bg-[var(--attention-fond)] px-4 py-3 text-[13px] text-[var(--attention-texte)]">
          Ce tiers est archive depuis le {formatDate(tiers.archiveLe)}. Il n&apos;apparait plus dans
          les listes ni dans les selecteurs, mais ses pieces et son historique restent consultables.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Carte>
            <EnTeteCarte titre="Fiche d'identite" />
            <CorpsCarte>
              <ListeDonnees>
                <Donnee libelle="Raison sociale">{tiers.raisonSociale}</Donnee>
                <Donnee libelle="Sigle">{tiers.sigle}</Donnee>
                <Donnee libelle="Forme">
                  {tiers.formeJuridique === "PERSONNE_MORALE" ? "Personne morale" : "Personne physique"}
                </Donnee>
                <Donnee libelle="NINEA">
                  {tiers.ninea ? <span className="font-mono text-[13px]">{tiers.ninea}</span> : null}
                </Donnee>
                <Donnee libelle="RCCM">
                  {tiers.rccm ? <span className="font-mono text-[13px]">{tiers.rccm}</span> : null}
                </Donnee>
                <Donnee libelle="Secteur">{tiers.secteur}</Donnee>
                <Donnee libelle="Adresse" pleineLargeur>
                  {[tiers.adresse, tiers.ville, tiers.region, tiers.pays].filter(Boolean).join(", ") || null}
                </Donnee>
                <Donnee libelle="Téléphone">{tiers.telephone}</Donnee>
                <Donnee libelle="E-mail">
                  {tiers.email ? (
                    <a href={`mailto:${tiers.email}`} className="text-[var(--accent)] hover:underline">
                      {tiers.email}
                    </a>
                  ) : null}
                </Donnee>
                <Donnee libelle="Site web">{tiers.siteWeb}</Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <PanneauContacts
            tiersId={tiers.id}
            contacts={tiers.contacts}
            peutCreer={peut(session, "contact.creer") && !archive}
            peutSupprimer={peut(session, "contact.annuler")}
          />

          {peut(session, "site.lire") && (
            <Carte>
              <EnTeteCarte
                titre="Sites rattaches"
                description="Sites dont ce tiers est le client ou le gestionnaire."
              />
              {tiers.sites.length === 0 ? (
                <CorpsCarte>
                  <EtatVide titre="Aucun site rattache" icone={<MapPin className="size-5" />} />
                </CorpsCarte>
              ) : (
                <ul className="divide-y divide-[var(--bordure)]">
                  {tiers.sites.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/sites/${s.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">
                            {s.nom}
                          </span>
                          <span className="block truncate text-[12px] text-[var(--texte-faible)]">
                            {[s.code, s.ville].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <Badge ton="neutre">{s.type}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Carte>
          )}

          {peut(session, "projet.lire") && tiers.projets.length > 0 && (
            <Carte>
              <EnTeteCarte
                titre="Projets"
                description={`${tiers.projets.length} projet${tiers.projets.length > 1 ? "s" : ""} · carnet en cours ${formatMontant(carnet)}`}
              />
              <ul className="divide-y divide-[var(--bordure)]">
                {tiers.projets.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/projets/${p.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">
                          {p.nom}
                        </span>
                        <span className="block truncate text-[12px] text-[var(--texte-faible)]">
                          {p.code} · {formatMontant(p.budgetVente)}
                        </span>
                      </span>
                      <BadgeStatut statut={p.statut} libelle={LIBELLE_STATUT_PROJET[p.statut]} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Carte>
          )}
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Conditions commerciales" />
            <CorpsCarte>
              <dl className="space-y-4">
                <Donnee libelle="Délai de paiement">
                  {tiers.delaiPaiementJours !== null
                    ? `${tiers.delaiPaiementJours} jours`
                    : `${societe?.delaiPaiementJours ?? 30} jours (defaut societe)`}
                </Donnee>
                <Donnee libelle="Plafond de credit">
                  {tiers.plafondCredit ? formatMontant(tiers.plafondCredit) : "Non plafonne"}
                </Donnee>
                <Donnee libelle="TVA">
                  {tiers.assujettiTva ? "Tiers assujetti" : "Tiers non assujetti"}
                </Donnee>
                <Donnee libelle="Créé le">{formatDate(tiers.creeLe)}</Donnee>
              </dl>
            </CorpsCarte>
          </Carte>

          {tiers.notes && (
            <Carte>
              <EnTeteCarte titre="Notes internes" />
              <CorpsCarte>
                <p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                  {tiers.notes}
                </p>
              </CorpsCarte>
            </Carte>
          )}

          {peut(session, "document.lire") && tiers.documents.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Documents" />
              <ul className="divide-y divide-[var(--bordure)]">
                {tiers.documents.map((d) => (
                  <li key={d.id} className="px-5 py-2.5">
                    <a
                      href={`/api/documents/${d.id}`}
                      className="block truncate text-[13px] text-[var(--accent)] hover:underline"
                    >
                      {d.nom}
                    </a>
                    <p className="text-[11.5px] text-[var(--texte-faible)]">
                      {d.categorie} · {formatDate(d.creeLe)}
                    </p>
                  </li>
                ))}
              </ul>
            </Carte>
          )}

          <Historique entite="Tiers" entiteId={tiers.id} />
        </div>
      </div>
    </>
  );
}
