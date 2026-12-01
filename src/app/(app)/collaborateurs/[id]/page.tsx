import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_TYPE_CONTRAT, LIBELLE_SITUATION_FAMILIALE } from "@/lib/validation";
import { formatDate, formatMontant } from "@/lib/utils";
import { EnTetePage, CodePiece, Avatar } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Historique } from "@/components/historique";
import { basculerArchivageCollaborateur } from "../actions";
import { PanneauHabilitations } from "./habilitations";
import { PanneauDossierDocuments } from "./dossier-documents";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const c = await prisma.collaborateur.findUnique({ where: { id }, select: { nom: true, prenom: true } });
  return { title: c ? `${c.prenom} ${c.nom}` : "Collaborateur" };
}

export default async function PageCollaborateurDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("collaborateur.lire");
  const { id } = await params;

  const collaborateur = await prisma.collaborateur.findUnique({
    where: { id },
    include: {
      utilisateur: {
        select: {
          id: true, email: true, actif: true, derniereConnexion: true,
          roles: { include: { role: { select: { libelle: true } } } },
        },
      },
      documents: {
        orderBy: [{ archiveLe: "asc" }, { creeLe: "desc" }],
        select: { id: true, nom: true, categorie: true, confidentialite: true, creeLe: true, archiveLe: true },
      },
      habilitations: { orderBy: { dateExpiration: "asc" } },
    },
  });
  if (!collaborateur) notFound();

  const [tempsAgg, absencesAgg] = await Promise.all([
    prisma.feuilleTemps.aggregate({ where: { collaborateurId: id }, _sum: { duree: true } }),
    prisma.absence.aggregate({ where: { collaborateurId: id, statut: "APPROUVEE" }, _sum: { nbJours: true } }),
  ]);
  const tempsTotal = tempsAgg._sum.duree ?? 0;
  const absencesJours = absencesAgg._sum.nbJours ?? 0;

  const archive = collaborateur.archiveLe !== null;
  const parti = collaborateur.dateSortie !== null && collaborateur.dateSortie <= new Date();
  const voitCouts = peut(session, "collaborateur.modifier");

  return (
    <>
      <EnTetePage
        titre={`${collaborateur.prenom} ${collaborateur.nom}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CodePiece>{collaborateur.matricule}</CodePiece>
            <Badge ton="neutre">{LIBELLE_TYPE_CONTRAT[collaborateur.typeContrat]}</Badge>
            {collaborateur.fonction && (
              <span className="text-[var(--texte-doux)]">{collaborateur.fonction}</span>
            )}
          </span>
        }
        badge={
          archive ? (
            <Badge ton="danger">Archive</Badge>
          ) : parti ? (
            <Badge ton="attention">Sorti des effectifs</Badge>
          ) : undefined
        }
        fil={[
          { libelle: "Collaborateurs", href: "/collaborateurs" },
          { libelle: `${collaborateur.prenom} ${collaborateur.nom}` },
        ]}
        actions={
          <>
            {peut(session, "collaborateur.modifier") && !archive && (
              <Link href={`/collaborateurs/${collaborateur.id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
            {peut(session, "collaborateur.annuler") && (
              <form action={basculerArchivageCollaborateur.bind(null, collaborateur.id)}>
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
            <EnTeteCarte titre="Dossier" />
            <CorpsCarte>
              <div className="mb-5 flex items-center gap-3">
                <Avatar prenom={collaborateur.prenom} nom={collaborateur.nom} taille="lg" />
                <div>
                  <p className="text-[15px] font-semibold text-[var(--texte)]">
                    {collaborateur.prenom} {collaborateur.nom}
                  </p>
                  <p className="text-[13px] text-[var(--texte-doux)]">
                    {[collaborateur.fonction, collaborateur.departement].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
              </div>
              <ListeDonnees>
                <Donnee libelle="Type de contrat">{LIBELLE_TYPE_CONTRAT[collaborateur.typeContrat]}</Donnee>
                <Donnee libelle="Date d'entrée">{formatDate(collaborateur.dateEntree)}</Donnee>
                <Donnee libelle="Date de sortie">{formatDate(collaborateur.dateSortie)}</Donnee>
                <Donnee libelle="Téléphone">{collaborateur.telephone}</Donnee>
                <Donnee libelle="E-mail">
                  {collaborateur.email ? (
                    <a href={`mailto:${collaborateur.email}`} className="text-[var(--accent)] hover:underline">
                      {collaborateur.email}
                    </a>
                  ) : null}
                </Donnee>
                <Donnee libelle="Adresse">{collaborateur.adresse}</Donnee>
                {voitCouts && (
                  <Donnee libelle="Salaire mensuel brut">
                    {collaborateur.salaire ? `${formatMontant(collaborateur.salaire)} / mois` : null}
                  </Donnee>
                )}
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <Carte>
            <EnTeteCarte titre="Dossier administratif" description="État civil, situation familiale et informations sociales." />
            <CorpsCarte>
              <ListeDonnees>
                <Donnee libelle="Date de naissance">{formatDate(collaborateur.dateNaissance)}</Donnee>
                <Donnee libelle="Lieu de naissance">{collaborateur.lieuNaissance}</Donnee>
                <Donnee libelle="Nationalité">{collaborateur.nationalite}</Donnee>
                <Donnee libelle="N° pièce d'identité">{collaborateur.numeroCni}</Donnee>
                <Donnee libelle="Situation familiale">
                  {collaborateur.situationFamiliale
                    ? LIBELLE_SITUATION_FAMILIALE[collaborateur.situationFamiliale] ?? collaborateur.situationFamiliale
                    : null}
                </Donnee>
                <Donnee libelle="Nombre d'enfants">{collaborateur.nombreEnfants || null}</Donnee>
                <Donnee libelle="Personne à prévenir">
                  {[collaborateur.contactUrgenceNom, collaborateur.contactUrgenceTelephone]
                    .filter(Boolean)
                    .join(" · ") || null}
                </Donnee>
                {voitCouts && (
                  <>
                    <Donnee libelle="N° sécurité sociale (IPRES/CSS)">{collaborateur.numeroSecuriteSociale}</Donnee>
                    <Donnee libelle="Banque">{collaborateur.banque}</Donnee>
                    <Donnee libelle="N° de compte / RIB">{collaborateur.numeroCompte}</Donnee>
                  </>
                )}
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <PanneauHabilitations
            collaborateurId={collaborateur.id}
            habilitations={collaborateur.habilitations}
            peutModifier={peut(session, "collaborateur.modifier")}
          />

          {(peut(session, "feuille_temps.lire") || peut(session, "absence.lire")) && (
            <Carte>
              <EnTeteCarte titre="Temps et absences" />
              <CorpsCarte>
                <dl className="grid grid-cols-2 gap-4">
                  <Donnee libelle="Temps saisi (jours)">{tempsTotal}</Donnee>
                  <Donnee libelle="Absences approuvées (jours)">{absencesJours}</Donnee>
                </dl>
                <div className="mt-4 flex gap-2">
                  {peut(session, "feuille_temps.lire") && (
                    <Link href={`/rh/temps?collab=${collaborateur.id}`}>
                      <Bouton variante="secondaire" taille="sm">Feuilles de temps</Bouton>
                    </Link>
                  )}
                  {peut(session, "absence.lire") && (
                    <Link href={`/rh/absences?q=${encodeURIComponent(collaborateur.nom)}`}>
                      <Bouton variante="secondaire" taille="sm">Absences</Bouton>
                    </Link>
                  )}
                </div>
              </CorpsCarte>
            </Carte>
          )}
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Compte FlowRun" />
            <CorpsCarte>
              {collaborateur.utilisateur ? (
                <dl className="space-y-4">
                  <Donnee libelle="Adresse de connexion">{collaborateur.utilisateur.email}</Donnee>
                  <Donnee libelle="État">
                    <Badge ton={collaborateur.utilisateur.actif ? "succes" : "neutre"}>
                      {collaborateur.utilisateur.actif ? "Actif" : "Desactive"}
                    </Badge>
                  </Donnee>
                  <Donnee libelle="Rôles">
                    {collaborateur.utilisateur.roles.map((r) => r.role.libelle).join(", ") || null}
                  </Donnee>
                  <Donnee libelle="Derniere connexion">
                    {formatDate(collaborateur.utilisateur.derniereConnexion)}
                  </Donnee>
                </dl>
              ) : (
                <p className="text-[13px] leading-6 text-[var(--texte-doux)]">
                  Aucun compte rattache. Ce collaborateur n&apos;accede pas a FlowRun.
                </p>
              )}
            </CorpsCarte>
          </Carte>

          {peut(session, "document.lire") && (
            <PanneauDossierDocuments
              collaborateurId={collaborateur.id}
              pieces={collaborateur.documents}
              peutAjouter={peut(session, "document.creer")}
              peutArchiver={peut(session, "document.annuler")}
            />
          )}

          <Historique entite="Collaborateur" entiteId={collaborateur.id} />
        </div>
      </div>
    </>
  );
}
