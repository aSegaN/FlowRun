import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulairePrestation } from "../formulaire";
import { creerPrestation } from "../actions";

export const metadata: Metadata = { title: "Nouvelle prestation" };
export const dynamic = "force-dynamic";

export default async function PageNouvellePrestation() {
  await exigerPermission("prestation.creer");
  const [societe, prochainCode] = await Promise.all([
    prisma.societe.findUnique({ where: { id: "societe" } }),
    apercuProchainNumero("PRESTATION"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouvelle prestation"
        fil={[{ libelle: "Prestations", href: "/prestations" }, { libelle: "Nouvelle" }]}
      />
      <FormulairePrestation
        action={creerPrestation}
        prochainCode={prochainCode}
        tauxTvaSociete={societe?.tauxTva ?? 18}
        assujettiTva={societe?.assujettiTva ?? false}
        retourHref="/prestations"
      />
    </div>
  );
}
