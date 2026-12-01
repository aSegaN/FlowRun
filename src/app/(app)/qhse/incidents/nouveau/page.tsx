import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireIncident } from "./formulaire";

export const metadata: Metadata = { title: "Déclarer un incident" };
export const dynamic = "force-dynamic";

export default async function PageNouvelIncident() {
  await exigerPermission("incident.creer");
  const [sites, projets, collaborateurs, prochainNumero] = await Promise.all([
    prisma.site.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { creeLe: "desc" } }),
    prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } }),
    apercuProchainNumero("INCIDENT"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage titre="Déclarer un incident" fil={[{ libelle: "QHSE" }, { libelle: "Incidents", href: "/qhse/incidents" }, { libelle: "Nouveau" }]} />
      <FormulaireIncident
        sites={sites}
        projets={projets}
        collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))}
        prochainNumero={prochainNumero}
      />
    </div>
  );
}
