import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireDepense } from "../formulaire";
import { creerDepense } from "../../actions";

export const metadata: Metadata = { title: "Nouvelle dépense" };
export const dynamic = "force-dynamic";

export default async function PageNouvelleDepense() {
  await exigerPermission("depense.creer");
  const [fournisseurs, projets, collaborateurs, societe] = await Promise.all([
    prisma.tiers.findMany({ where: { archiveLe: null, natures: { contains: "FOURNISSEUR" } }, select: { id: true, raisonSociale: true }, orderBy: { raisonSociale: "asc" } }),
    prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { creeLe: "desc" } }),
    prisma.collaborateur.findMany({ where: { archiveLe: null }, select: { id: true, nom: true, prenom: true }, orderBy: { nom: "asc" } }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage
        titre="Nouvelle dépense"
        fil={[{ libelle: "Finances" }, { libelle: "Dépenses", href: "/finances/depenses" }, { libelle: "Nouvelle" }]}
      />
      <FormulaireDepense
        action={creerDepense}
        fournisseurs={fournisseurs}
        projets={projets}
        collaborateurs={collaborateurs.map((c) => ({ id: c.id, nom: `${c.prenom} ${c.nom}` }))}
        assujettiTva={societe?.assujettiTva ?? false}
        tauxTvaDefaut={societe?.tauxTva ?? 18}
        retourHref="/finances/depenses"
      />
    </div>
  );
}
