import { redirect } from "next/navigation";
import { exigerModule, peut } from "@/lib/autorisation";
import { lireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Le module Achats n'a pas de tableau de bord propre : on entre par les demandes. */
export default async function PageAchats() {
  await exigerModule("achats");
  const session = await lireSession();
  if (peut(session, "demande_achat.lire")) redirect("/achats/demandes");
  if (peut(session, "commande_fournisseur.lire")) redirect("/achats/commandes");
  redirect("/achats/factures");
}
