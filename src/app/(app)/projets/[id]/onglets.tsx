import Link from "next/link";
import { cn } from "@/lib/utils";
import { peut } from "@/lib/autorisation";
import type { UtilisateurSession } from "@/lib/session";

/** Onglets d'un projet : aperçu, activités, ordres de travail, réceptions. */
export function OngletsProjet({
  projetId,
  actif,
  session,
  compteurs,
}: {
  projetId: string;
  actif: "apercu" | "activites" | "ot" | "pv";
  session: UtilisateurSession;
  compteurs?: { activites?: number; ot?: number; pv?: number };
}) {
  const onglets = [
    { cle: "apercu", libelle: "Aperçu", href: `/projets/${projetId}`, visible: true, n: undefined as number | undefined },
    { cle: "activites", libelle: "Activités", href: `/projets/${projetId}/activites`, visible: peut(session, "activite.lire"), n: compteurs?.activites },
    { cle: "ot", libelle: "Ordres de travail", href: `/projets/${projetId}/ot`, visible: peut(session, "ordre_travail.lire"), n: compteurs?.ot },
    { cle: "pv", libelle: "Réceptions", href: `/projets/${projetId}/pv`, visible: peut(session, "pv_reception.lire"), n: compteurs?.pv },
  ].filter((o) => o.visible);

  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--bordure)]">
      {onglets.map((o) => (
        <Link
          key={o.cle}
          href={o.href}
          className={cn(
            "relative -mb-px flex items-center gap-2 px-3.5 py-2.5 text-[13.5px] font-medium whitespace-nowrap transition-colors",
            actif === o.cle
              ? "border-b-2 border-[var(--accent)] text-[var(--texte)]"
              : "border-b-2 border-transparent text-[var(--texte-doux)] hover:text-[var(--texte)]",
          )}
        >
          {o.libelle}
          {typeof o.n === "number" && o.n > 0 && (
            <span className="rounded-full bg-[var(--surface-douce)] px-1.5 py-0.5 text-[10.5px] text-[var(--texte-faible)]">{o.n}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
