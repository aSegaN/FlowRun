import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireTiers } from "../formulaire";
import { creerTiers } from "../actions";

export const metadata: Metadata = { title: "Nouveau tiers" };
export const dynamic = "force-dynamic";

export default async function PageNouveauTiers() {
  await exigerPermission("tiers.creer");
  const [societe, prochainCode] = await Promise.all([
    prisma.societe.findUnique({ where: { id: "societe" } }),
    apercuProchainNumero("CLIENT"),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Nouveau tiers"
        description={`Le code sera attribue automatiquement a l'enregistrement (prochain code client : ${prochainCode}).`}
        fil={[{ libelle: "Clients et fournisseurs", href: "/tiers" }, { libelle: "Nouveau" }]}
      />
      <FormulaireTiers
        action={creerTiers}
        delaiParDefaut={societe?.delaiPaiementJours ?? 30}
        retourHref="/tiers"
      />
    </div>
  );
}
