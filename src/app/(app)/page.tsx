import Link from "next/link";
import { AlertTriangle, ArrowRight, Wrench } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerSession, peut } from "@/lib/autorisation";
import { formatMontant, formatMontantCompact, formatDate, formatRelatif } from "@/lib/utils";
import { LIBELLE_STATUT_PROJET, LIBELLE_FAMILLE } from "@/lib/validation";
import { LIBELLE_ACTION_AUDIT, type ActionAudit } from "@/lib/audit";
import { EnTetePage, EtatVide, Avatar, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur, BarreRepartition } from "@/components/ui/tuile";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";

export const dynamic = "force-dynamic";

export default async function TableauDeBord() {
  const session = await exigerSession();

  const voitTiers = peut(session, "tiers.lire");
  const voitProjets = peut(session, "projet.lire");
  const voitSites = peut(session, "site.lire");
  const voitEquipements = peut(session, "equipement.lire");
  const voitAudit = peut(session, "audit.lire");

  const dansTrenteJours = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
  const maintenant = new Date();

  const [
    nbClients,
    nbFournisseurs,
    nbSites,
    nbEquipements,
    projets,
    equipementsAMaintenir,
    journal,
    societe,
  ] = await Promise.all([
    voitTiers
      ? prisma.tiers.count({ where: { archiveLe: null, natures: { contains: "CLIENT" } } })
      : Promise.resolve(0),
    voitTiers
      ? prisma.tiers.count({ where: { archiveLe: null, natures: { contains: "FOURNISSEUR" } } })
      : Promise.resolve(0),
    voitSites ? prisma.site.count({ where: { archiveLe: null } }) : Promise.resolve(0),
    voitEquipements ? prisma.equipement.count({ where: { archiveLe: null } }) : Promise.resolve(0),
    voitProjets
      ? prisma.projet.findMany({
          where: { archiveLe: null },
          include: { client: { select: { raisonSociale: true } }, sites: { select: { id: true } } },
          orderBy: { modifieLe: "desc" },
        })
      : Promise.resolve([]),
    voitEquipements
      ? prisma.equipement.findMany({
          where: {
            archiveLe: null,
            prochaineMaintenance: { not: null, lte: dansTrenteJours },
            etat: { not: "CEDE" },
          },
          orderBy: { prochaineMaintenance: "asc" },
          take: 6,
        })
      : Promise.resolve([]),
    voitAudit
      ? prisma.journalAudit.findMany({ orderBy: { horodatage: "desc" }, take: 8 })
      : Promise.resolve([]),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);

  const projetsActifs = projets.filter((p) => ["EN_PREPARATION", "EN_COURS", "SUSPENDU"].includes(p.statut));
  const carnet = projetsActifs.reduce((somme, p) => somme + p.budgetVente, 0);
  const coutsPrevus = projetsActifs.reduce((somme, p) => somme + p.budgetCout, 0);
  const margePrevue = carnet - coutsPrevus;
  const tauxMarge = carnet > 0 ? Math.round((margePrevue / carnet) * 100) : 0;

  const projetsEnRetard = projetsActifs.filter(
    (p) => p.dateFinPrevue && p.dateFinPrevue < maintenant && p.statut !== "LIVRE",
  );

  const repartitionStatut = Object.keys(LIBELLE_STATUT_PROJET)
    .map((statut) => ({
      libelle: LIBELLE_STATUT_PROJET[statut]!,
      valeur: projets.filter((p) => p.statut === statut).length,
      href: `/projets?statut=${statut}`,
    }))
    .filter((l) => l.valeur > 0);

  const repartitionFamille = Object.keys(LIBELLE_FAMILLE)
    .map((famille) => ({
      libelle: LIBELLE_FAMILLE[famille]!,
      valeur: projetsActifs.filter((p) => p.famille === famille).length,
      href: `/projets?famille=${famille}`,
    }))
    .filter((l) => l.valeur > 0)
    .sort((a, b) => b.valeur - a.valeur);

  const heure = new Date().getHours();
  const salutation = heure < 12 ? "Bonjour" : heure < 18 ? "Bon après-midi" : "Bonsoir";

  return (
    <>
      <EnTetePage
        titre={`${salutation}, ${session.prenom}`}
        description={
          <>
            Vue consolidée de {societe?.nomCommercial ?? "l'entreprise"} au {formatDate(maintenant)}.
            {!voitProjets && " Certains indicateurs sont masqués selon vos droits."}
          </>
        }
        badge={
          societe?.assujettiTva ? (
            <Badge ton="info">Régime réel · TVA {societe.tauxTva} %</Badge>
          ) : (
            <Badge ton="neutre">Régime CGU · sans TVA</Badge>
          )
        }
      />

      {/* Indicateurs */}
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {voitProjets && (
          <>
            <TuileIndicateur
              libelle="Carnet en cours"
              valeur={formatMontantCompact(carnet)}
              unite="F CFA"
              precision={`${projetsActifs.length} projet${projetsActifs.length > 1 ? "s" : ""} actif${projetsActifs.length > 1 ? "s" : ""}`}
              icone="Briefcase"
              ton="marque"
              href="/projets"
            />
            <TuileIndicateur
              libelle="Marge prévisionnelle"
              valeur={formatMontantCompact(margePrevue)}
              unite="F CFA"
              precision={carnet > 0 ? `${tauxMarge} % du carnet` : "Aucun budget saisi"}
              icone="TrendingUp"
              ton={tauxMarge >= 20 ? "succes" : tauxMarge > 0 ? "attention" : "danger"}
            />
          </>
        )}
        {voitTiers && (
          <TuileIndicateur
            libelle="Clients actifs"
            valeur={nbClients}
            precision={`${nbFournisseurs} fournisseur${nbFournisseurs > 1 ? "s" : ""} référencés`}
            icone="Building2"
            href="/tiers?nature=CLIENT"
          />
        )}
        {voitSites && (
          <TuileIndicateur
            libelle="Sites référencés"
            valeur={nbSites}
            precision={voitEquipements ? `${nbEquipements} équipements suivis` : undefined}
            icone="MapPin"
            href="/sites"
          />
        )}
      </section>

      {/* Alertes operationnelles */}
      {(projetsEnRetard.length > 0 || equipementsAMaintenir.length > 0) && (
        <section className="mb-6 grid gap-4 lg:grid-cols-2">
          {projetsEnRetard.length > 0 && (
            <Carte>
              <EnTeteCarte
                titre={
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="size-4 text-[var(--danger-texte)]" aria-hidden />
                    Projets au-delà de la date de fin prévue
                  </span>
                }
                description={`${projetsEnRetard.length} projet${projetsEnRetard.length > 1 ? "s" : ""} à replanifier ou à clôturer.`}
              />
              <ul className="divide-y divide-[var(--bordure)]">
                {projetsEnRetard.slice(0, 5).map((p) => (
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
                          {p.client?.raisonSociale ?? "Sans client"} · échéance {formatDate(p.dateFinPrevue)}
                        </span>
                      </span>
                      <BadgeStatut statut={p.statut} libelle={LIBELLE_STATUT_PROJET[p.statut]} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Carte>
          )}

          {equipementsAMaintenir.length > 0 && (
            <Carte>
              <EnTeteCarte
                titre={
                  <span className="flex items-center gap-2">
                    <Wrench className="size-4 text-[var(--attention-texte)]" aria-hidden />
                    Maintenances à programmer
                  </span>
                }
                description="Équipements dont l'échéance tombe dans les 30 jours ou est dépassée."
              />
              <ul className="divide-y divide-[var(--bordure)]">
                {equipementsAMaintenir.map((e) => {
                  const depasse = e.prochaineMaintenance! < maintenant;
                  return (
                    <li key={e.id}>
                      <Link
                        href={`/equipements/${e.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">
                            {e.libelle}
                          </span>
                          <span className="block truncate text-[12px] text-[var(--texte-faible)]">
                            {e.code}
                            {e.immatriculation ? ` · ${e.immatriculation}` : ""}
                          </span>
                        </span>
                        <Badge ton={depasse ? "danger" : "attention"}>
                          {depasse ? "Dépassée le " : "Le "}
                          {formatDate(e.prochaineMaintenance)}
                        </Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Carte>
          )}
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-3">
        {/* Projets recents */}
        {voitProjets && (
          <Carte className="lg:col-span-2">
            <EnTeteCarte
              titre="Projets récemment mis à jour"
              description="Les dossiers sur lesquels l'équipe a travaillé en dernier."
              action={
                <Link href="/projets">
                  <Bouton variante="discret" taille="sm">
                    Tous les projets
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Bouton>
                </Link>
              }
            />
            {projets.length === 0 ? (
              <EtatVide
                titre="Aucun projet enregistré"
                description="Créez un premier projet pour suivre son avancement, ses sites et sa marge."
                action={
                  peut(session, "projet.creer") ? (
                    <Link href="/projets/nouveau">
                      <Bouton taille="sm">Créer un projet</Bouton>
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-[var(--bordure)]">
                {projets.slice(0, 6).map((p) => {
                  const marge = p.budgetVente - p.budgetCout;
                  return (
                    <li key={p.id}>
                      <Link
                        href={`/projets/${p.id}`}
                        className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[13.5px] font-medium text-[var(--texte)]">
                              {p.nom}
                            </span>
                            <CodePiece>{p.code}</CodePiece>
                          </span>
                          <span className="mt-0.5 block truncate text-[12px] text-[var(--texte-faible)]">
                            {p.client?.raisonSociale ?? "Sans client"} · {p.sites.length} site
                            {p.sites.length > 1 ? "s" : ""} · {LIBELLE_FAMILLE[p.famille]}
                          </span>
                        </span>

                        <span className="hidden w-28 shrink-0 sm:block">
                          <span className="flex items-center justify-between text-[11px] text-[var(--texte-faible)]">
                            <span>Avancement</span>
                            <span className="tabulaire">{p.avancement} %</span>
                          </span>
                          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--surface-douce)]">
                            <span
                              className="block h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${Math.max(p.avancement, 2)}%` }}
                            />
                          </span>
                        </span>

                        <span className="tabulaire hidden w-28 shrink-0 text-right text-[12.5px] md:block">
                          <span className="block font-medium text-[var(--texte)]">
                            {formatMontantCompact(p.budgetVente)}
                          </span>
                          <span
                            className={
                              marge >= 0
                                ? "block text-[var(--succes-texte)]"
                                : "block text-[var(--danger-texte)]"
                            }
                          >
                            {marge >= 0 ? "+" : ""}
                            {formatMontantCompact(marge)}
                          </span>
                        </span>

                        <BadgeStatut
                          statut={p.statut}
                          libelle={LIBELLE_STATUT_PROJET[p.statut]}
                          className="shrink-0"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Carte>
        )}

        {/* Repartitions */}
        {voitProjets && projets.length > 0 && (
          <div className="space-y-4">
            <Carte>
              <EnTeteCarte titre="Portefeuille par statut" />
              <CorpsCarte>
                <BarreRepartition lignes={repartitionStatut} total={projets.length} />
              </CorpsCarte>
            </Carte>
            {repartitionFamille.length > 0 && (
              <Carte>
                <EnTeteCarte
                  titre="Activité en cours par métier"
                  description="Sur les projets actifs uniquement."
                />
                <CorpsCarte>
                  <BarreRepartition lignes={repartitionFamille} total={projetsActifs.length} />
                </CorpsCarte>
              </Carte>
            )}
          </div>
        )}
      </section>

      {/* Journal */}
      {voitAudit && journal.length > 0 && (
        <section className="mt-4">
          <Carte>
            <EnTeteCarte
              titre="Dernières opérations"
              description="Journal d'audit — qui a fait quoi, et quand."
              action={
                <Link href="/administration/audit">
                  <Bouton variante="discret" taille="sm">
                    Journal complet
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Bouton>
                </Link>
              }
            />
            <ul className="divide-y divide-[var(--bordure)]">
              {journal.map((e) => {
                const [prenomActeur = "", nomActeur = ""] = e.acteur.split(" ");
                return (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-2.5">
                    <Avatar prenom={prenomActeur} nom={nomActeur} taille="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-[var(--texte)]">{e.resume}</span>
                      <span className="block truncate text-[11.5px] text-[var(--texte-faible)]">
                        {e.acteur.replace(/<.*>/, "").trim() || "système"} · {e.entite}
                      </span>
                    </span>
                    <BadgeStatut
                      statut={e.action}
                      libelle={LIBELLE_ACTION_AUDIT[e.action as ActionAudit] ?? e.action}
                      className="hidden shrink-0 sm:inline-flex"
                    />
                    <span className="shrink-0 text-[11.5px] whitespace-nowrap text-[var(--texte-faible)]">
                      {formatRelatif(e.horodatage)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Carte>
        </section>
      )}

      {voitProjets && projets.length > 0 && (
        <p className="mt-6 text-[12px] leading-5 text-[var(--texte-faible)]">
          Carnet et marge calculés sur les budgets prévisionnels saisis dans les projets actifs
          ({formatMontant(carnet)} de produit attendu, {formatMontant(coutsPrevus)} de coûts prévus).
          Les montants réels proviennent de la facturation et des dépenses.
        </p>
      )}
    </>
  );
}
