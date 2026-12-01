import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireCollaborateur } from "../../formulaire";
import { modifierCollaborateur } from "../../actions";

export const metadata: Metadata = { title: "Modifier un collaborateur" };
export const dynamic = "force-dynamic";

export default async function PageModifierCollaborateur({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigerPermission("collaborateur.modifier");
  const { id } = await params;

  const collaborateur = await prisma.collaborateur.findUnique({ where: { id } });
  if (!collaborateur) notFound();

  // Comptes libres, plus celui deja rattache a ce collaborateur.
  const comptes = await prisma.utilisateur.findMany({
    where: {
      archiveLe: null,
      OR: [{ collaborateur: null }, { id: collaborateur.utilisateurId ?? "__aucun__" }],
    },
    select: { id: true, nom: true, prenom: true, email: true },
    orderBy: { nom: "asc" },
  });

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={`${collaborateur.prenom} ${collaborateur.nom}`}
        fil={[
          { libelle: "Collaborateurs", href: "/collaborateurs" },
          { libelle: `${collaborateur.prenom} ${collaborateur.nom}`, href: `/collaborateurs/${collaborateur.id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulaireCollaborateur
        action={modifierCollaborateur.bind(null, id)}
        collaborateur={collaborateur}
        comptes={comptes}
        retourHref={`/collaborateurs/${collaborateur.id}`}
      />
    </div>
  );
}
