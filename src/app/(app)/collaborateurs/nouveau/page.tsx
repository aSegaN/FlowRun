import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireCollaborateur } from "../formulaire";
import { creerCollaborateur } from "../actions";

export const metadata: Metadata = { title: "Nouveau collaborateur" };
export const dynamic = "force-dynamic";

export default async function PageNouveauCollaborateur() {
  await exigerPermission("collaborateur.creer");
  const [comptes, prochainMatricule] = await Promise.all([
    prisma.utilisateur.findMany({
      where: { archiveLe: null, collaborateur: null },
      select: { id: true, nom: true, prenom: true, email: true },
      orderBy: { nom: "asc" },
    }),
    apercuProchainNumero("COLLABORATEUR"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouveau collaborateur"
        fil={[{ libelle: "Collaborateurs", href: "/collaborateurs" }, { libelle: "Nouveau" }]}
      />
      <FormulaireCollaborateur
        action={creerCollaborateur}
        comptes={comptes}
        prochainMatricule={prochainMatricule}
        retourHref="/collaborateurs"
      />
    </div>
  );
}
