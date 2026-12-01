import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { LIBELLE_STATUT_PV, LIBELLE_AVIS, LIBELLE_GRAVITE, peutSignerPv } from "@/lib/operations";
import { formatDate } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee, ListeDonnees } from "@/components/ui/carte";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Historique } from "@/components/historique";
import { PanneauReserve, BoutonLeverReserve, BoutonSignerPv } from "./panneaux";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await prisma.pvReception.findUnique({ where: { id }, select: { numero: true } });
  return { title: p?.numero ?? "PV de réception" };
}

export default async function PagePvDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("pv_reception.lire");
  const { id } = await params;

  const pv = await prisma.pvReception.findUnique({
    where: { id },
    include: {
      projet: { select: { id: true, nom: true, code: true } },
      sites: { include: { site: { select: { id: true, nom: true, code: true } } } },
      reserves: { include: { site: { select: { nom: true } } }, orderBy: { creeLe: "asc" } },
    },
  });
  if (!pv) notFound();

  const reservesOuvertes = pv.reserves.filter((r) => r.statut === "OUVERTE").length;
  const peutModifier = peut(session, "pv_reception.modifier");
  const signable = peutSignerPv(pv.statut) && peut(session, "pv_reception.valider");

  return (
    <>
      <EnTetePage
        titre={`PV de réception ${pv.numero}`}
        description={
          <Link href={`/projets/${pv.projet.id}`} className="text-[var(--accent)] hover:underline">{pv.projet.nom}</Link>
        }
        badge={
          <>
            <BadgeStatut statut={pv.statut} libelle={LIBELLE_STATUT_PV[pv.statut]} />
            {reservesOuvertes > 0 && <Badge ton="attention">{reservesOuvertes} réserve{reservesOuvertes > 1 ? "s" : ""} ouverte{reservesOuvertes > 1 ? "s" : ""}</Badge>}
          </>
        }
        fil={[
          { libelle: "Projets", href: "/projets" },
          { libelle: pv.projet.nom, href: `/projets/${pv.projet.id}/pv` },
          { libelle: pv.numero },
        ]}
        actions={
          <Link href={`/impression/pv/${pv.id}`} target="_blank">
            <Bouton variante="secondaire"><Printer className="size-3.5" aria-hidden />Imprimer / PDF</Bouton>
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {signable && (
            <Carte>
              <EnTeteCarte titre="Signature" description="Acte la réception et met à jour le statut des sites du projet." />
              <CorpsCarte>
                <BoutonSignerPv id={pv.id} reservesOuvertes={reservesOuvertes} />
              </CorpsCarte>
            </Carte>
          )}

          <Carte>
            <EnTeteCarte titre={`Sites réceptionnés (${pv.sites.length})`} />
            <ul className="divide-y divide-[var(--bordure)]">
              {pv.sites.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <Link href={`/sites/${s.site.id}`} className="min-w-0 group">
                    <span className="block truncate text-[13.5px] font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">{s.site.nom}</span>
                    <CodePiece className="mt-0.5">{s.site.code}</CodePiece>
                  </Link>
                  <Badge ton={s.avis === "ACCEPTE" ? "succes" : s.avis === "REFUSE" ? "danger" : "attention"}>
                    {LIBELLE_AVIS[s.avis]}
                  </Badge>
                </li>
              ))}
            </ul>
          </Carte>

          <Carte>
            <EnTeteCarte
              titre={`Réserves (${pv.reserves.length})`}
              description="Les réserves doivent être levées pour solder la réception."
              action={peutModifier ? <PanneauReserve pvId={pv.id} sites={pv.sites.map((s) => ({ id: s.site.id, nom: s.site.nom }))} /> : undefined}
            />
            {pv.reserves.length === 0 ? (
              <CorpsCarte>
                <p className="text-[13px] text-[var(--texte-doux)]">Aucune réserve. Réception conforme.</p>
              </CorpsCarte>
            ) : (
              <ul className="divide-y divide-[var(--bordure)]">
                {pv.reserves.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className={r.statut === "LEVEE" ? "text-[13.5px] text-[var(--texte-faible)] line-through" : "text-[13.5px] text-[var(--texte)]"}>{r.libelle}</span>
                        <Badge ton={r.gravite === "MAJEURE" ? "danger" : "neutre"}>{LIBELLE_GRAVITE[r.gravite]}</Badge>
                      </span>
                      <span className="mt-0.5 block text-[12px] text-[var(--texte-faible)]">
                        {r.site?.nom ?? "Général"}
                        {r.statut === "LEVEE" && r.dateLevee ? ` · levée le ${formatDate(r.dateLevee)}` : ""}
                      </span>
                    </span>
                    {r.statut === "OUVERTE" ? (
                      peutModifier ? <BoutonLeverReserve id={r.id} pvId={pv.id} /> : <Badge ton="attention">Ouverte</Badge>
                    ) : (
                      <Badge ton="succes">Levée</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        </div>

        <div className="space-y-4">
          <Carte>
            <EnTeteCarte titre="Informations" />
            <CorpsCarte>
              <ListeDonnees className="grid-cols-1 sm:grid-cols-1 lg:grid-cols-1">
                <Donnee libelle="Date">{formatDate(pv.date)}</Donnee>
                <Donnee libelle="Objet">{pv.objet}</Donnee>
                <Donnee libelle="Signataire client">{pv.signataireClient}</Donnee>
                <Donnee libelle="Signataire FLOW NRG">{pv.signataireEntreprise}</Donnee>
              </ListeDonnees>
              {pv.observations && (
                <p className="mt-4 border-t border-[var(--bordure)] pt-3 text-[13px] leading-6 whitespace-pre-line text-[var(--texte-doux)]">
                  {pv.observations}
                </p>
              )}
            </CorpsCarte>
          </Carte>

          <Historique entite="PvReception" entiteId={pv.id} />
        </div>
      </div>
    </>
  );
}
