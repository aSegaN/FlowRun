import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigerPermission } from "@/lib/autorisation";
import { estFacture } from "@/lib/ventes";
import { chargerPieceImprimable } from "@/lib/document-pdf";
import { DocumentImprimable } from "@/components/document-imprimable";

export const metadata: Metadata = { title: "Impression de la facture", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PageImpressionFacture({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("facture.lire");
  const { id } = await params;
  const data = await chargerPieceImprimable(id);
  if (!data || !(estFacture(data.piece.type) || data.piece.type === "AVOIR")) notFound();

  return (
    <DocumentImprimable
      piece={data.piece}
      societe={data.societe}
      client={data.client}
    />
  );
}
