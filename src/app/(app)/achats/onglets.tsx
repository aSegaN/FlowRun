import Link from "next/link";
import { cn } from "@/lib/utils";
import { peut } from "@/lib/autorisation";
import type { UtilisateurSession } from "@/lib/session";

/** Onglets de navigation du module Achats, filtrés par permission. */
export function OngletsAchats({
  actif,
  session,
}: {
  actif: "demandes" | "commandes" | "factures";
  session: UtilisateurSession;
}) {
  const onglets = [
    { cle: "demandes", libelle: "Demandes", href: "/achats/demandes", visible: peut(session, "demande_achat.lire") },
    { cle: "commandes", libelle: "Commandes fournisseurs", href: "/achats/commandes", visible: peut(session, "commande_fournisseur.lire") },
    { cle: "factures", libelle: "Factures fournisseurs", href: "/achats/factures", visible: peut(session, "facture_fournisseur.lire") },
  ].filter((o) => o.visible);

  if (onglets.length <= 1) return null;

  return (
    <div className="mb-4 flex gap-1 border-b border-[var(--bordure)]">
      {onglets.map((o) => (
        <Link
          key={o.cle}
          href={o.href}
          className={cn(
            "relative -mb-px px-3.5 py-2.5 text-[13.5px] font-medium transition-colors",
            actif === o.cle
              ? "border-b-2 border-[var(--accent)] text-[var(--texte)]"
              : "border-b-2 border-transparent text-[var(--texte-doux)] hover:text-[var(--texte)]",
          )}
        >
          {o.libelle}
        </Link>
      ))}
    </div>
  );
}
