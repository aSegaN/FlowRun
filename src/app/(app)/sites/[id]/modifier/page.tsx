import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireSite } from "../../formulaire";
import { modifierSite } from "../../actions";

export const metadata: Metadata = { title: "Modifier un site" };
export const dynamic = "force-dynamic";

export default async function PageModifierSite({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("site.modifier");
  const { id } = await params;

  const [site, clients] = await Promise.all([
    prisma.site.findUnique({ where: { id } }),
    prisma.tiers.findMany({
      where: { archiveLe: null },
      select: { id: true, raisonSociale: true, code: true },
      orderBy: { raisonSociale: "asc" },
    }),
  ]);
  if (!site) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={site.nom}
        fil={[
          { libelle: "Sites", href: "/sites" },
          { libelle: site.nom, href: `/sites/${site.id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulaireSite
        action={modifierSite.bind(null, id)}
        site={site}
        clients={clients}
        retourHref={`/sites/${site.id}`}
      />
    </div>
  );
}
