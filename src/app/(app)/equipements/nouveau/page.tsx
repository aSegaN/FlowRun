import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireEquipement } from "../formulaire";
import { creerEquipement } from "../actions";

export const metadata: Metadata = { title: "Nouvel equipement" };
export const dynamic = "force-dynamic";

export default async function PageNouvelEquipement() {
  const session = await exigerPermission("equipement.creer");
  const [sites, prochainCode] = await Promise.all([
    prisma.site.findMany({
      where: { archiveLe: null },
      select: { id: true, nom: true, code: true },
      orderBy: { nom: "asc" },
    }),
    apercuProchainNumero("EQUIPEMENT"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouvel équipement"
        fil={[{ libelle: "Equipements", href: "/equipements" }, { libelle: "Nouveau" }]}
      />
      <FormulaireEquipement
        action={creerEquipement}
        sites={sites}
        prochainCode={prochainCode}
        retourHref="/equipements"
        autoriserMaintenanceManuelle={session.estSuperAdmin}
      />
    </div>
  );
}
