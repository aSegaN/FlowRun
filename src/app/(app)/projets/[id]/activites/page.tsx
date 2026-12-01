import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { BadgeStatut } from "@/components/ui/badge";
import { LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { chargerEnteteProjet } from "../charger-entete";
import { OngletsProjet } from "../onglets";
import { PanneauActivites } from "./panneau";

export const metadata: Metadata = { title: "Activités du projet" };
export const dynamic = "force-dynamic";

export default async function PageActivites({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("activite.lire");
  const { id } = await params;
  const entete = await chargerEnteteProjet(id);
  if (!entete) notFound();
  const { projet, compteurs } = entete;

  const [activites, sites, collaborateurs] = await Promise.all([
    prisma.activite.findMany({
      where: { projetId: id },
      orderBy: [{ ordre: "asc" }, { creeLe: "asc" }],
      include: { site: { select: { nom: true } } },
    }),
    prisma.projetSite.findMany({ where: { projetId: id }, include: { site: { select: { id: true, nom: true } } } }),
    prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } }),
  ]);

  const nomsCollab = new Map(collaborateurs.map((c) => [c.id, `${c.prenom} ${c.nom}`]));

  return (
    <>
      <EnTetePage
        titre={projet.nom}
        description={<Link href={`/projets/${id}`} className="font-mono text-[12px] text-[var(--texte-faible)]">{projet.code}</Link>}
        badge={<BadgeStatut statut={projet.statut} libelle={LIBELLE_STATUT_PROJET[projet.statut]} />}
        fil={[{ libelle: "Projets", href: "/projets" }, { libelle: projet.nom, href: `/projets/${id}` }, { libelle: "Activités" }]}
      />
      <OngletsProjet projetId={id} actif="activites" session={session} compteurs={compteurs} />

      <PanneauActivites
        projetId={id}
        activites={activites.map((a) => ({
          id: a.id,
          libelle: a.libelle,
          description: a.description,
          type: a.type,
          statut: a.statut,
          avancement: a.avancement,
          siteNom: a.site?.nom ?? null,
          responsableNom: a.responsableId ? (nomsCollab.get(a.responsableId) ?? null) : null,
          dateFinPrevue: a.dateFinPrevue,
        }))}
        sites={sites.map((s) => ({ id: s.site.id, nom: s.site.nom }))}
        collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))}
        peutCreer={peut(session, "activite.creer")}
        peutModifier={peut(session, "activite.modifier")}
        peutSupprimer={peut(session, "activite.annuler")}
      />
    </>
  );
}
