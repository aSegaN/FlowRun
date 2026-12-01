import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigerPermission } from "@/lib/autorisation";
import { prisma } from "@/lib/prisma";
import { tracer } from "@/lib/audit";
import { descripteurExport } from "@/lib/exports/registre";
import type { ParametresListe } from "@/lib/liste";
import { ListeImprimable } from "@/components/liste-imprimable";

export const metadata: Metadata = {
  title: "Impression de la liste",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function PageImpressionListe({
  params,
  searchParams,
}: {
  params: Promise<{ entite: string }>;
  searchParams: Promise<ParametresListe>;
}) {
  const { entite } = await params;
  const descripteur = descripteurExport(entite);
  if (!descripteur) notFound();

  const session = await exigerPermission(descripteur.permission);
  const parametres = await searchParams;

  const [lignes, societe] = await Promise.all([
    descripteur.charger(parametres, session),
    prisma.societe.findUnique({
      where: { id: "societe" },
      select: { nomCommercial: true, ninea: true, rccm: true },
    }),
  ]);

  await tracer({
    action: "EXPORT",
    entite: `Export:${entite}`,
    session,
    resume: `Impression PDF « ${descripteur.titre} » (${lignes.length} ligne${lignes.length > 1 ? "s" : ""}).`,
  });

  return (
    <ListeImprimable
      titre={descripteur.titre}
      societe={societe ?? { nomCommercial: "FLOW NRG", ninea: null, rccm: null }}
      colonnes={descripteur.colonnes(session)}
      lignes={lignes}
    />
  );
}
