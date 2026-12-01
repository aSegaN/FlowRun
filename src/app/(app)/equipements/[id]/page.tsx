import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_CATEGORIE_EQUIPEMENT, LIBELLE_ETAT_EQUIPEMENT } from "@/lib/validation";
import { formatDate, formatMontant } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Historique } from "@/components/historique";
import { basculerArchivageEquipement } from "../actions";
import { BlocMaintenance, type FicheMaintenance } from "./bloc-maintenance";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const e = await prisma.equipement.findUnique({ where: { id }, select: { libelle: true } });
  return { title: e?.libelle ?? "Equipement" };
}

export default async function PageEquipementDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("equipement.lire");
  const { id } = await params;

  const equipement = await prisma.equipement.findUnique({
    where: { id },
    include: {
      site: { select: { id: true, nom: true, code: true } },
      maintenances: { orderBy: { creeLe: "desc" } },
    },
  });
  if (!equipement) notFound();

  const dateIso = (d: Date | null) => (d ? d.toISOString() : null);
  const fiches: FicheMaintenance[] = equipement.maintenances.map((m) => ({
    id: m.id,
    numero: m.numero,
    type: m.type,
    statut: m.statut,
    datePrevue: dateIso(m.datePrevue),
    dateRealisation: dateIso(m.dateRealisation),
    intervenant: m.intervenant,
    compteRendu: m.compteRendu,
    resultat: m.resultat,
    prochaineEcheance: dateIso(m.prochaineEcheance),
    cout: m.cout,
    valideLe: dateIso(m.valideLe),
  }));

  const archive = equipement.archiveLe !== null;
  const maintenant = new Date();
  const maintenanceDepassee =
    equipement.prochaineMaintenance !== null && equipement.prochaineMaintenance < maintenant;

  return (
    <>
      <EnTetePage
        titre={equipement.libelle}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CodePiece>{equipement.code}</CodePiece>
            <Badge ton="neutre">{LIBELLE_CATEGORIE_EQUIPEMENT[equipement.categorie]}</Badge>
            <BadgeStatut statut={equipement.etat} libelle={LIBELLE_ETAT_EQUIPEMENT[equipement.etat]} />
          </span>
        }
        badge={archive ? <Badge ton="danger">Archive</Badge> : undefined}
        fil={[{ libelle: "Equipements", href: "/equipements" }, { libelle: equipement.libelle }]}
        actions={
          <>
            {peut(session, "equipement.modifier") && !archive && (
              <Link href={`/equipements/${equipement.id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
            {peut(session, "equipement.annuler") && (
              <form action={basculerArchivageEquipement.bind(null, equipement.id)}>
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

      {maintenanceDepassee && !archive && (
        <div className="mb-5 rounded-[var(--radius-md)] bg-[var(--danger-fond)] px-4 py-3 text-[13px] text-[var(--danger-texte)]">
          Maintenance depassee depuis le {formatDate(equipement.prochaineMaintenance)}. Programmez
          l&apos;intervention ou mettez l&apos;équipement hors service.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Carte>
            <EnTeteCarte titre="Caracteristiques" />
            <CorpsCarte>
              <ListeDonnees>
                <Donnee libelle="Marque">{equipement.marque}</Donnee>
                <Donnee libelle="Modèle">{equipement.modele}</Donnee>
                <Donnee libelle="Numéro de serie">
                  {equipement.numeroSerie ? (
                    <span className="font-mono text-[13px]">{equipement.numeroSerie}</span>
                  ) : null}
                </Donnee>
                <Donnee libelle="Immatriculation">{equipement.immatriculation}</Donnee>
                <Donnee libelle="Date d'acquisition">{formatDate(equipement.dateAcquisition)}</Donnee>
                <Donnee libelle="Valeur d'acquisition">
                  {equipement.valeurAcquisition ? formatMontant(equipement.valeurAcquisition) : null}
                </Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>

          <BlocMaintenance
            equipementId={equipement.id}
            fiches={fiches}
            peutDeclarer={peut(session, "equipement.modifier") && !archive}
            peutValider={peut(session, "equipement.valider") && !archive}
          />

          {equipement.notes && (
            <Carte>
              <EnTeteCarte titre="Notes" />
              <CorpsCarte>
                <p className="text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                  {equipement.notes}
                </p>
              </CorpsCarte>
            </Carte>
          )}
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Affectation et suivi" />
            <CorpsCarte>
              <dl className="space-y-4">
                <Donnee libelle="État">{LIBELLE_ETAT_EQUIPEMENT[equipement.etat]}</Donnee>
                <Donnee libelle="Site">
                  {equipement.site ? (
                    <Link href={`/sites/${equipement.site.id}`} className="text-[var(--accent)] hover:underline">
                      {equipement.site.nom}
                    </Link>
                  ) : null}
                </Donnee>
                <Donnee libelle="Prochaine maintenance">
                  {equipement.prochaineMaintenance ? (
                    <span className={maintenanceDepassee ? "text-[var(--danger-texte)]" : undefined}>
                      {formatDate(equipement.prochaineMaintenance)}
                    </span>
                  ) : null}
                </Donnee>
                <Donnee libelle="Créé le">{formatDate(equipement.creeLe)}</Donnee>
              </dl>
            </CorpsCarte>
          </Carte>

          <Historique entite="Equipement" entiteId={equipement.id} />
        </div>
      </div>
    </>
  );
}
