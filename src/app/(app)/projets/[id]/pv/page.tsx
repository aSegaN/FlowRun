import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { LIBELLE_STATUT_PV } from "@/lib/operations";
import { formatDate } from "@/lib/utils";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { chargerEnteteProjet } from "../charger-entete";
import { OngletsProjet } from "../onglets";
import { FormulairePv } from "./formulaire";

export const metadata: Metadata = { title: "Réceptions du projet" };
export const dynamic = "force-dynamic";

export default async function PagePvProjet({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("pv_reception.lire");
  const { id } = await params;
  const entete = await chargerEnteteProjet(id);
  if (!entete) notFound();
  const { projet, compteurs } = entete;

  const [pvs, projetSites, prochainNumero] = await Promise.all([
    prisma.pvReception.findMany({
      where: { projetId: id },
      orderBy: { date: "desc" },
      include: { _count: { select: { sites: true, reserves: true } }, reserves: { where: { statut: "OUVERTE" }, select: { id: true } } },
    }),
    prisma.projetSite.findMany({ where: { projetId: id }, include: { site: { select: { id: true, nom: true, code: true } } } }),
    apercuProchainNumero("PV_RECEPTION"),
  ]);

  return (
    <>
      <EnTetePage
        titre={projet.nom}
        description={<Link href={`/projets/${id}`} className="font-mono text-[12px] text-[var(--texte-faible)]">{projet.code}</Link>}
        badge={<BadgeStatut statut={projet.statut} libelle={LIBELLE_STATUT_PROJET[projet.statut]} />}
        fil={[{ libelle: "Projets", href: "/projets" }, { libelle: projet.nom, href: `/projets/${id}` }, { libelle: "Réceptions" }]}
      />
      <OngletsProjet projetId={id} actif="pv" session={session} compteurs={compteurs} />

      {peut(session, "pv_reception.creer") && (
        <FormulairePv
          projetId={id}
          sites={projetSites.map((s) => ({ id: s.site.id, nom: s.site.nom, code: s.site.code }))}
          prochainNumero={prochainNumero}
        />
      )}

      {pvs.length === 0 ? (
        <Carte>
          <EtatVide
            icone={<ClipboardCheck className="size-5" />}
            titre="Aucun PV de réception"
            description="Le PV de réception acte la livraison des sites et déclenche la facturation."
          />
        </Carte>
      ) : (
        <ul className="space-y-2">
          {pvs.map((pv) => (
            <li key={pv.id}>
              <Link href={`/receptions/${pv.id}`} className="carte flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[var(--surface-survol)]">
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <CodePiece>{pv.numero}</CodePiece>
                    <span className="text-[13.5px] font-medium text-[var(--texte)]">{pv.objet ?? "Réception"}</span>
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[var(--texte-faible)]">
                    {formatDate(pv.date)} · {pv._count.sites} site{pv._count.sites > 1 ? "s" : ""}
                    {pv.reserves.length > 0 && ` · ${pv.reserves.length} réserve(s) ouverte(s)`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {pv.reserves.length > 0 && <Badge ton="attention">{pv.reserves.length} réserve{pv.reserves.length > 1 ? "s" : ""}</Badge>}
                  <BadgeStatut statut={pv.statut} libelle={LIBELLE_STATUT_PV[pv.statut]} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
