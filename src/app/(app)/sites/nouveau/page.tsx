import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireSite } from "../formulaire";
import { creerSite } from "../actions";

export const metadata: Metadata = { title: "Nouveau site" };
export const dynamic = "force-dynamic";

export default async function PageNouveauSite() {
  await exigerPermission("site.creer");
  const [clients, prochainCode] = await Promise.all([
    prisma.tiers.findMany({
      where: { archiveLe: null },
      select: { id: true, raisonSociale: true, code: true },
      orderBy: { raisonSociale: "asc" },
    }),
    apercuProchainNumero("SITE"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouveau site"
        fil={[{ libelle: "Sites", href: "/sites" }, { libelle: "Nouveau" }]}
      />
      <FormulaireSite action={creerSite} clients={clients} prochainCode={prochainCode} retourHref="/sites" />
    </div>
  );
}
