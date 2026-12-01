import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireDemande } from "./formulaire";

export const metadata: Metadata = { title: "Nouvelle demande d'achat" };
export const dynamic = "force-dynamic";

export default async function PageNouvelleDemande() {
  await exigerPermission("demande_achat.creer");
  const [fournisseurs, projets, prestations, societe, prochainNumero] = await Promise.all([
    prisma.tiers.findMany({ where: { archiveLe: null, natures: { contains: "FOURNISSEUR" } }, select: { id: true, raisonSociale: true }, orderBy: { raisonSociale: "asc" } }),
    prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, code: true }, orderBy: { creeLe: "desc" } }),
    prisma.prestation.findMany({ where: { archiveLe: null, actif: true }, select: { id: true, code: true, libelle: true, unite: true, coutStandard: true }, orderBy: { libelle: "asc" } }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
    apercuProchainNumero("DEMANDE_ACHAT"),
  ]);
  return (
    <div className="mx-auto max-w-5xl">
      <EnTetePage titre="Nouvelle demande d'achat" fil={[{ libelle: "Achats" }, { libelle: "Demandes", href: "/achats/demandes" }, { libelle: "Nouvelle" }]} />
      <FormulaireDemande
        fournisseurs={fournisseurs}
        projets={projets}
        prestations={prestations}
        assujettiTva={societe?.assujettiTva ?? false}
        tauxTvaDefaut={societe?.tauxTva ?? 18}
        prochainNumero={prochainNumero}
      />
    </div>
  );
}
