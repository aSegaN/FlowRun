import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireUtilisateur } from "../formulaire";
import { creerUtilisateur } from "../../actions";

export const metadata: Metadata = { title: "Nouveau compte" };
export const dynamic = "force-dynamic";

export default async function PageNouvelUtilisateur() {
  const session = await exigerPermission("utilisateur.creer");
  const roles = await prisma.role.findMany({
    select: { id: true, code: true, libelle: true, description: true },
    orderBy: { rang: "asc" },
  });

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouveau compte"
        fil={[
          { libelle: "Administration" },
          { libelle: "Utilisateurs", href: "/administration/utilisateurs" },
          { libelle: "Nouveau" },
        ]}
      />
      <FormulaireUtilisateur
        action={creerUtilisateur}
        roles={roles}
        peutAttribuerSuperAdmin={session.estSuperAdmin}
        retourHref="/administration/utilisateurs"
      />
    </div>
  );
}
