import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireTiers } from "../../formulaire";
import { modifierTiers } from "../../actions";

export const metadata: Metadata = { title: "Modifier un tiers" };
export const dynamic = "force-dynamic";

export default async function PageModifierTiers({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("tiers.modifier");
  const { id } = await params;

  const [tiers, societe, contact] = await Promise.all([
    prisma.tiers.findUnique({ where: { id } }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
    prisma.contact.findFirst({
      where: { tiersId: id, principal: true },
      select: { nom: true, prenom: true, fonction: true, telephone: true, email: true },
    }),
  ]);
  if (!tiers) notFound();

  const action = modifierTiers.bind(null, id);

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={tiers.raisonSociale}
        description={`Code ${tiers.code} — le code et l'historique restent inchanges.`}
        fil={[
          { libelle: "Clients et fournisseurs", href: "/tiers" },
          { libelle: tiers.raisonSociale, href: `/tiers/${tiers.id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulaireTiers
        action={action}
        tiers={tiers}
        contactPrincipal={contact}
        delaiParDefaut={societe?.delaiPaiementJours ?? 30}
        retourHref={`/tiers/${tiers.id}`}
      />
    </div>
  );
}
