import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, MapPin, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { rentabiliteProjet } from "@/lib/rentabilite";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_FAMILLE, LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { formatDate, formatMontant } from "@/lib/utils";
import { EnTetePage, CodePiece, EtatVide } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { TuileIndicateur } from "@/components/ui/tuile";
import { Historique } from "@/components/historique";
import { basculerArchivageProjet } from "../actions";
import { LigneSite } from "./ligne-site";
import { OngletsProjet } from "./onglets";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await prisma.projet.findUnique({ where: { id }, select: { nom: true } });
  return { title: p?.nom ?? "Projet" };
}

export default async function PageProjetDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("projet.lire");
  const { id } = await params;

  const projet = await prisma.projet.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, raisonSociale: true, code: true } },
      sites: {
        include: { site: { select: { id: true, nom: true, code: true, ville: true, type: true } } },
        orderBy: { site: { nom: "asc" } },
      },
      documents: { where: { archiveLe: null }, orderBy: { creeLe: "desc" }, take: 10 },
      activites: { select: { id: true } },
      _count: { select: { ordresTravail: true, pvReceptions: true } },
    },
  });
  if (!projet) notFound();

  const responsable = projet.responsableId
    ? await prisma.utilisateur.findUnique({
        where: { id: projet.responsableId },
        select: { nom: true, prenom: true, email: true },
      })
    : null;

  const archive = projet.archiveLe !== null;
  // Rentabilité réelle : visible pour qui peut lire les factures.
  const voitRentabilite = peut(session, "facture.lire") || peut(session, "mouvement.lire");
  const rentab = voitRentabilite ? await rentabiliteProjet(projet.id) : null;

  const marge = projet.budgetVente - projet.budgetCout;
  const tauxMarge = projet.budgetVente > 0 ? Math.round((marge / projet.budgetVente) * 100) : 0;
  const maintenant = new Date();
  const enRetard =
    projet.dateFinPrevue !== null &&
    projet.dateFinPrevue < maintenant &&
    !["LIVRE", "CLOTURE", "ANNULE"].includes(projet.statut);

  const receptionnes = projet.sites.filter((s) => s.statut === "RECEPTIONNE").length;
  const avecReserve = projet.sites.filter((s) => s.statut === "RESERVE").length;
  const peutModifier = peut(session, "projet.modifier") && !archive;

  return (
    <>
      <EnTetePage
        titre={projet.nom}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CodePiece>{projet.code}</CodePiece>
            <Badge ton="neutre">{LIBELLE_FAMILLE[projet.famille]}</Badge>
            {projet.client && (
              <Link href={`/tiers/${projet.client.id}`} className="text-[var(--accent)] hover:underline">
                {projet.client.raisonSociale}
              </Link>
            )}
          </span>
        }
        badge={
          <>
            <BadgeStatut statut={projet.statut} libelle={LIBELLE_STATUT_PROJET[projet.statut]} />
            {archive && <Badge ton="danger">Archive</Badge>}
          </>
        }
        fil={[{ libelle: "Projets", href: "/projets" }, { libelle: projet.nom }]}
        actions={
          <>
            {peutModifier && (
              <Link href={`/projets/${projet.id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
            {peut(session, "projet.annuler") && (
              <form action={basculerArchivageProjet.bind(null, projet.id)}>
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

      <OngletsProjet
        projetId={projet.id}
        actif="apercu"
        session={session}
        compteurs={{ activites: projet.activites.length, ot: projet._count.ordresTravail, pv: projet._count.pvReceptions }}
      />

      {enRetard && (
        <div className="mb-5 rounded-[var(--radius-md)] bg-[var(--danger-fond)] px-4 py-3 text-[13px] text-[var(--danger-texte)]">
          La date de fin prevue ({formatDate(projet.dateFinPrevue)}) est depassee et le projet
          n&apos;est ni livré ni clôturé. Replanifiez l&apos;échéance ou mettez à jour le statut.
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur
          libelle="Produit attendu HT"
          valeur={formatMontant(projet.budgetVente, false)}
          unite="F CFA"
          icone="TrendingUp"
          ton="marque"
        />
        <TuileIndicateur
          libelle="Coûts prévus"
          valeur={formatMontant(projet.budgetCout, false)}
          unite="F CFA"
          icone="Receipt"
        />
        <TuileIndicateur
          libelle="Marge prévisionnelle"
          valeur={formatMontant(marge, false)}
          unite="F CFA"
          precision={projet.budgetVente > 0 ? `${tauxMarge} % du produit` : undefined}
          icone="Percent"
          ton={marge >= 0 ? "succes" : "danger"}
        />
        <TuileIndicateur
          libelle="Sites receptionnes"
          valeur={`${receptionnes} / ${projet.sites.length}`}
          precision={avecReserve > 0 ? `${avecReserve} avec reserve` : "Aucune reserve"}
          icone="MapPin"
          ton={avecReserve > 0 ? "attention" : "neutre"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Carte>
            <EnTeteCarte
              titre={`Sites d'intervention (${projet.sites.length})`}
              description={
                peutModifier
                  ? "Faites evoluer le statut de chaque site au fil de l'execution."
                  : "Avancement par site."
              }
            />
            {projet.sites.length === 0 ? (
              <CorpsCarte>
                <EtatVide
                  icone={<MapPin className="size-5" />}
                  titre="Aucun site rattache"
                  description="Rattachez les sites concernes pour suivre l'exécution site par site."
                  action={
                    peutModifier ? (
                      <Link href={`/projets/${projet.id}/modifier`}>
                        <Bouton taille="sm">Rattacher des sites</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </CorpsCarte>
            ) : (
              <ul className="divide-y divide-[var(--bordure)]">
                {projet.sites.map((ps) => (
                  <LigneSite
                    key={ps.id}
                    projetSiteId={ps.id}
                    projetId={projet.id}
                    site={ps.site}
                    statut={ps.statut}
                    modifiable={peutModifier}
                  />
                ))}
              </ul>
            )}
          </Carte>

          <Carte>
            <EnTeteCarte titre="Objet et périmètre" />
            <CorpsCarte>
              <p className="text-[13.5px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                {projet.description ?? "Aucun objet saisi."}
              </p>
            </CorpsCarte>
          </Carte>

          <Carte>
            <EnTeteCarte
              titre="Exécution"
              description="Ordres de travail, rapports d'intervention, bons de livraison et PV de réception — livraison prévue en phase 3."
            />
            <CorpsCarte>
              <p className="text-[13px] leading-6 text-[var(--texte-doux)]">
                Le projet, ses sites et son budget sont en place. La phase 3 branchera dessus les
                ordres de travail, les rapports d&apos;intervention, les bons de livraison et les PV
                de reception multisites, ainsi que le cout reel issu des achats, des depenses et des
                feuilles de temps.
              </p>
            </CorpsCarte>
          </Carte>
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Pilotage" />
            <CorpsCarte>
              <div className="mb-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] font-medium text-[var(--texte-doux)]">Avancement</span>
                  <span className="tabulaire text-[15px] font-semibold text-[var(--texte)]">
                    {projet.avancement} %
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-douce)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width]"
                    style={{ width: `${Math.max(projet.avancement, 2)}%` }}
                  />
                </div>
              </div>
              <dl className="space-y-4">
                <Donnee libelle="Statut">{LIBELLE_STATUT_PROJET[projet.statut]}</Donnee>
                <Donnee libelle="Responsable">
                  {responsable ? `${responsable.prenom} ${responsable.nom}` : null}
                </Donnee>
                <Donnee libelle="Debut">{formatDate(projet.dateDebut)}</Donnee>
                <Donnee libelle="Fin prévue">
                  <span className={enRetard ? "text-[var(--danger-texte)]" : undefined}>
                    {formatDate(projet.dateFinPrevue)}
                  </span>
                </Donnee>
                <Donnee libelle="Fin réelle">{formatDate(projet.dateFinReelle)}</Donnee>
              </dl>
            </CorpsCarte>
          </Carte>

          <Carte>
            <EnTeteCarte titre="Budget" />
            <CorpsCarte>
              <ListeDonnees className="grid-cols-1 sm:grid-cols-1 lg:grid-cols-1">
                <Donnee libelle="Produit attendu HT">{formatMontant(projet.budgetVente)}</Donnee>
                <Donnee libelle="Coûts prévus">{formatMontant(projet.budgetCout)}</Donnee>
                <Donnee libelle="Marge prévisionnelle">
                  <span className={marge >= 0 ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]"}>
                    {formatMontant(marge)} ({tauxMarge} %)
                  </span>
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          {rentab && (
            <Carte>
              <EnTeteCarte
                titre="Rentabilité réelle"
                description="Facturé au client face aux coûts réellement imputés au projet."
              />
              <CorpsCarte>
                <ListeDonnees className="grid-cols-1 sm:grid-cols-1 lg:grid-cols-1">
                  <Donnee libelle="Produit facturé HT">{formatMontant(rentab.produitFactureHT)}</Donnee>
                  <Donnee libelle="Encaissé">{formatMontant(rentab.encaisse)}</Donnee>
                  <Donnee libelle="Coûts réels imputés">{formatMontant(rentab.coutsReels)}</Donnee>
                  <Donnee libelle="Marge réelle">
                    <span className={rentab.margeReelle >= 0 ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]"}>
                      {formatMontant(rentab.margeReelle)}
                      {rentab.tauxMargeReelle !== null && ` (${rentab.tauxMargeReelle} %)`}
                    </span>
                  </Donnee>
                </ListeDonnees>
                <p className="mt-3 text-[11.5px] leading-5 text-[var(--texte-faible)]">
                  Coûts = dépenses approuvées ou payées + factures fournisseurs, imputées à ce projet.
                  À comparer à la marge prévisionnelle ci-dessus.
                </p>
              </CorpsCarte>
            </Carte>
          )}

          {projet.notes && (
            <Carte>
              <EnTeteCarte titre="Notes internes" />
              <CorpsCarte>
                <p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                  {projet.notes}
                </p>
              </CorpsCarte>
            </Carte>
          )}

          {peut(session, "document.lire") && projet.documents.length > 0 && (
            <Carte>
              <EnTeteCarte titre="Documents" />
              <ul className="divide-y divide-[var(--bordure)]">
                {projet.documents.map((d) => (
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

          <Historique entite="Projet" entiteId={projet.id} />
        </div>
      </div>
    </>
  );
}
