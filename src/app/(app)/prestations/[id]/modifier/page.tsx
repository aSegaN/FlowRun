import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulairePrestation } from "../../formulaire";
import { modifierPrestation } from "../../actions";

export const metadata: Metadata = { title: "Modifier une prestation" };
export const dynamic = "force-dynamic";

export default async function PageModifierPrestation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigerPermission("prestation.modifier");
  const { id } = await params;

  const [prestation, societe] = await Promise.all([
    prisma.prestation.findUnique({ where: { id } }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);
  if (!prestation) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={prestation.libelle}
        fil={[
          { libelle: "Prestations", href: "/prestations" },
          { libelle: prestation.libelle, href: `/prestations/${prestation.id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulairePrestation
        action={modifierPrestation.bind(null, id)}
        prestation={prestation}
        tauxTvaSociete={societe?.tauxTva ?? 18}
        assujettiTva={societe?.assujettiTva ?? false}
        retourHref={`/prestations/${prestation.id}`}
      />
    </div>
  );
}
