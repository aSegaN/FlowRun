import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigerPermission } from "@/lib/autorisation";
import { estDevis } from "@/lib/ventes";
import { chargerPieceImprimable } from "@/lib/document-pdf";
import { DocumentImprimable } from "@/components/document-imprimable";

export const metadata: Metadata = { title: "Impression du devis", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PageImpressionDevis({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("devis.lire");
  const { id } = await params;
  const data = await chargerPieceImprimable(id);
  if (!data || !estDevis(data.piece.type)) notFound();

  return <DocumentImprimable piece={data.piece} societe={data.societe} client={data.client} />;
}
