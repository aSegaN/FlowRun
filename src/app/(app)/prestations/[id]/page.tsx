import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_FAMILLE, LIBELLE_NATURE_PRESTATION } from "@/lib/validation";
import { formatMontant, formatDate } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Historique } from "@/components/historique";
import { basculerArchivagePrestation } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await prisma.prestation.findUnique({ where: { id }, select: { libelle: true } });
  return { title: p?.libelle ?? "Prestation" };
}

export default async function PagePrestationDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("prestation.lire");
  const { id } = await params;

  const [prestation, societe] = await Promise.all([
    prisma.prestation.findUnique({ where: { id } }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);
  if (!prestation) notFound();

  const archive = prestation.archiveLe !== null;
  const marge = prestation.prixUnitaire - prestation.coutStandard;
  const tauxMarge = prestation.prixUnitaire > 0 ? Math.round((marge / prestation.prixUnitaire) * 100) : null;
  const taux = prestation.tauxTva ?? societe?.tauxTva ?? 18;
  const ttc = societe?.assujettiTva
    ? Math.round(prestation.prixUnitaire * (1 + taux / 100))
    : prestation.prixUnitaire;

  return (
    <>
      <EnTetePage
        titre={prestation.libelle}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CodePiece>{prestation.code}</CodePiece>
            <Badge ton="neutre">{LIBELLE_FAMILLE[prestation.famille]}</Badge>
            <Badge ton="neutre">{LIBELLE_NATURE_PRESTATION[prestation.nature]}</Badge>
          </span>
        }
        badge={archive ? <Badge ton="danger">Archivee</Badge> : undefined}
        fil={[{ libelle: "Prestations", href: "/prestations" }, { libelle: prestation.libelle }]}
        actions={
          <>
            {peut(session, "prestation.modifier") && !archive && (
              <Link href={`/prestations/${prestation.id}/modifier`}>
                <Bouton variante="secondaire">
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier
                </Bouton>
              </Link>
            )}
            {peut(session, "prestation.annuler") && (
              <form action={basculerArchivagePrestation.bind(null, prestation.id)}>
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
            <EnTeteCarte titre="Description" />
            <CorpsCarte>
              <p className="text-[13.5px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                {prestation.description ?? "Aucune description saisie."}
              </p>
            </CorpsCarte>
          </Carte>

          <Carte>
            <EnTeteCarte titre="Tarification" description={`Unite de facturation : ${prestation.unite}`} />
            <CorpsCarte>
              <ListeDonnees>
                <Donnee libelle="Prix de vente HT">
                  <span className="text-[15px] font-semibold">{formatMontant(prestation.prixUnitaire)}</span>
                </Donnee>
                <Donnee libelle="Coût standard">{formatMontant(prestation.coutStandard)}</Donnee>
                <Donnee libelle="Marge unitaire">
                  <span className={marge >= 0 ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]"}>
                    {formatMontant(marge)}
                    {tauxMarge !== null && ` (${tauxMarge} %)`}
                  </span>
                </Donnee>
                <Donnee libelle="TVA appliquee">
                  {societe?.assujettiTva
                    ? `${taux} %${prestation.tauxTva !== null ? " (specifique)" : " (taux societe)"}`
                    : "Non applicable — regime CGU"}
                </Donnee>
                <Donnee libelle="Prix TTC indicatif">{formatMontant(ttc)}</Donnee>
                <Donnee libelle="Créée le">{formatDate(prestation.creeLe)}</Donnee>
              </ListeDonnees>
            </CorpsCarte>
          </Carte>
        </div>

        <div className="space-y-4">
          <Historique entite="Prestation" entiteId={prestation.id} />
        </div>
      </div>
    </>
  );
}
