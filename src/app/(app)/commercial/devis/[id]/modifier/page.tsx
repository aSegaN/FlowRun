import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { estDevis } from "@/lib/ventes";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireDevis } from "../../../formulaire-devis";
import { chargerReferencesVente } from "../../../charger";
import { modifierDevis } from "../../../actions";

export const metadata: Metadata = { title: "Modifier le devis" };
export const dynamic = "force-dynamic";

export default async function PageModifierDevis({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("devis.modifier");
  const { id } = await params;

  const [piece, refs] = await Promise.all([
    prisma.pieceVente.findUnique({ where: { id }, include: { lignes: { orderBy: { ordre: "asc" } } } }),
    chargerReferencesVente(),
  ]);
  if (!piece || !estDevis(piece.type)) notFound();
  if (piece.statut !== "BROUILLON") redirect(`/commercial/devis/${id}`);

  const lignes = piece.lignes.map((l) => ({
    cle: l.id,
    prestationId: l.prestationId,
    designation: l.designation,
    description: l.description ?? "",
    quantite: l.quantite,
    unite: l.unite,
    prixUnitaire: l.prixUnitaire,
    remisePct: l.remisePct,
    tauxTva: l.tauxTva,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <EnTetePage
        titre={`Modifier ${piece.numero}`}
        fil={[
          { libelle: "Commercial" },
          { libelle: "Devis", href: "/commercial/devis" },
          { libelle: piece.numero, href: `/commercial/devis/${id}` },
          { libelle: "Modifier" },
        ]}
      />
      <FormulaireDevis
        action={modifierDevis.bind(null, id)}
        piece={{ ...piece, lignes }}
        clients={refs.clients}
        projets={refs.projets}
        prestations={refs.prestations}
        assujettiTva={refs.assujettiTva}
        tauxTvaDefaut={refs.tauxTvaDefaut}
        dureeValiditeDefaut={refs.dureeValiditeDefaut}
        retourHref={`/commercial/devis/${id}`}
      />
    </div>
  );
}
