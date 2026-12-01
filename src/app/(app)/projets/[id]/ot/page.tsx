import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { nomsCollaborateurs } from "@/lib/noms";
import { LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { EnTetePage } from "@/components/ui/divers";
import { BadgeStatut } from "@/components/ui/badge";
import { ListeOT } from "@/components/liste-ot";
import { chargerEnteteProjet } from "../charger-entete";
import { OngletsProjet } from "../onglets";
import { PanneauCreationOT } from "./panneau";

export const metadata: Metadata = { title: "Ordres de travail du projet" };
export const dynamic = "force-dynamic";

export default async function PageOTProjet({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("ordre_travail.lire");
  const { id } = await params;
  const entete = await chargerEnteteProjet(id);
  if (!entete) notFound();
  const { projet, compteurs } = entete;

  const [ots, projetSites, collaborateurs, prochainNumero] = await Promise.all([
    prisma.ordreTravail.findMany({ where: { projetId: id }, orderBy: { creeLe: "desc" }, include: { site: { select: { nom: true } } } }),
    prisma.projetSite.findMany({ where: { projetId: id }, include: { site: { select: { id: true, nom: true } } } }),
    prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } }),
    apercuProchainNumero("ORDRE_TRAVAIL"),
  ]);

  const noms = await nomsCollaborateurs(ots.map((o) => o.responsableId));

  return (
    <>
      <EnTetePage
        titre={projet.nom}
        description={<Link href={`/projets/${id}`} className="font-mono text-[12px] text-[var(--texte-faible)]">{projet.code}</Link>}
        badge={<BadgeStatut statut={projet.statut} libelle={LIBELLE_STATUT_PROJET[projet.statut]} />}
        fil={[{ libelle: "Projets", href: "/projets" }, { libelle: projet.nom, href: `/projets/${id}` }, { libelle: "Ordres de travail" }]}
      />
      <OngletsProjet projetId={id} actif="ot" session={session} compteurs={compteurs} />

      {peut(session, "ordre_travail.creer") && (
        <PanneauCreationOT
          projetId={id}
          sites={projetSites.map((s) => ({ id: s.site.id, nom: s.site.nom }))}
          collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))}
          prochainNumero={prochainNumero}
        />
      )}

      <ListeOT
        ots={ots.map((o) => ({
          id: o.id, numero: o.numero, objet: o.objet, statut: o.statut,
          datePlanifiee: o.datePlanifiee, dateRealisation: o.dateRealisation,
          siteNom: o.site?.nom ?? null,
          responsableNom: o.responsableId ? (noms.get(o.responsableId) ?? null) : null,
        }))}
      />
    </>
  );
}
