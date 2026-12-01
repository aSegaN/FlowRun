import Link from "next/link";
import { cn } from "@/lib/utils";

export type Onglet = { cle: string; libelle: string; href: string; visible?: boolean };

/** Barre d'onglets générique, pilotée par l'URL. */
export function Onglets({ onglets, actif }: { onglets: Onglet[]; actif: string }) {
  const visibles = onglets.filter((o) => o.visible !== false);
  if (visibles.length <= 1) return null;
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--bordure)]">
      {visibles.map((o) => (
        <Link
          key={o.cle}
          href={o.href}
          className={cn(
            "relative -mb-px px-3.5 py-2.5 text-[13.5px] font-medium whitespace-nowrap transition-colors",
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
