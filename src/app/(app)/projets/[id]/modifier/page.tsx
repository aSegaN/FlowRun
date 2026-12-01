import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireProjet } from "../../formulaire";
import { modifierProjet } from "../../actions";

export const metadata: Metadata = { title: "Modifier un projet" };
export const dynamic = "force-dynamic";

export default async function PageModifierProjet({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("projet.modifier");
  const { id } = await params;

  const [projet, clients, sites, responsables] = await Promise.all([
    prisma.projet.findUnique({ where: { id }, include: { sites: { select: { siteId: true } } } }),
    prisma.tiers.findMany({
      where: { archiveLe: null, natures: { contains: "CLIENT" } },
      select: { id: true, raisonSociale: true, code: true },
      orderBy: { raisonSociale: "asc" },
    }),
    prisma.site.findMany({
      where: { archiveLe: null },
      select: { id: true, nom: true, code: true, ville: true, clientId: true },
      orderBy: { nom: "asc" },
    }),
    prisma.utilisateur.findMany({
      where: { archiveLe: null, actif: true },
      select: { id: true, nom: true, prenom: true },
      orderBy: { nom: "asc" },
    }),
  ]);
  if (!projet) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={projet.nom}
        description={`Code ${projet.code}`}
        fil={[
          { libelle: "Projets", href: "/projets" },
          { libelle: projet.nom, href: `/projets/${projet.id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulaireProjet
        action={modifierProjet.bind(null, id)}
        projet={projet}
        clients={clients}
        sites={sites}
        responsables={responsables}
        retourHref={`/projets/${projet.id}`}
      />
    </div>
  );
}
