import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { construireGroupesPermissions } from "@/lib/groupes-permissions";
import { EnTetePage } from "@/components/ui/divers";
import { MatricePermissions } from "../matrice";
import { creerRole } from "../../actions";

export const metadata: Metadata = { title: "Nouveau role" };
export const dynamic = "force-dynamic";

export default async function PageNouveauRole() {
  await exigerPermission("role.creer");
  const permissions = await prisma.permission.findMany({
    select: { code: true, ressource: true, action: true, moduleCode: true },
  });

  return (
    <div className="mx-auto max-w-5xl">
      <EnTetePage
        titre="Nouveau rôle"
        description="Composez un profil sur mesure en cochant les permissions, ressource par ressource."
        fil={[
          { libelle: "Administration" },
          { libelle: "Roles", href: "/administration/roles" },
          { libelle: "Nouveau" },
        ]}
      />
      <MatricePermissions
        action={creerRole}
        groupes={construireGroupesPermissions(permissions)}
        permissionsInitiales={[]}
        modifiable
        creation
      />
    </div>
  );
}
