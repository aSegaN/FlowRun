import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireEquipement } from "../../formulaire";
import { modifierEquipement } from "../../actions";

export const metadata: Metadata = { title: "Modifier un equipement" };
export const dynamic = "force-dynamic";

export default async function PageModifierEquipement({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await exigerPermission("equipement.modifier");
  const { id } = await params;

  const [equipement, sites] = await Promise.all([
    prisma.equipement.findUnique({ where: { id } }),
    prisma.site.findMany({
      where: { archiveLe: null },
      select: { id: true, nom: true, code: true },
      orderBy: { nom: "asc" },
    }),
  ]);
  if (!equipement) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={equipement.libelle}
        fil={[
          { libelle: "Equipements", href: "/equipements" },
          { libelle: equipement.libelle, href: `/equipements/${equipement.id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulaireEquipement
        action={modifierEquipement.bind(null, id)}
        equipement={equipement}
        sites={sites}
        retourHref={`/equipements/${equipement.id}`}
        autoriserMaintenanceManuelle={session.estSuperAdmin}
      />
    </div>
  );
}
