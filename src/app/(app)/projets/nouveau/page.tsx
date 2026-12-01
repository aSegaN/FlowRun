import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireProjet } from "../formulaire";
import { creerProjet } from "../actions";

export const metadata: Metadata = { title: "Nouveau projet" };
export const dynamic = "force-dynamic";

export default async function PageNouveauProjet() {
  await exigerPermission("projet.creer");
  const [clients, sites, responsables, prochainCode] = await Promise.all([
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
    apercuProchainNumero("PROJET"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouveau projet"
        fil={[{ libelle: "Projets", href: "/projets" }, { libelle: "Nouveau" }]}
      />
      <FormulaireProjet
        action={creerProjet}
        clients={clients}
        sites={sites}
        responsables={responsables}
        prochainCode={prochainCode}
        retourHref="/projets"
      />
    </div>
  );
}
