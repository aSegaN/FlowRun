"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Download, FileSpreadsheet, FileText, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bouton « Exporter » des listes. Il reprend les paramètres d'URL courants
 * (recherche, filtres, tri) : l'export porte donc exactement sur ce que
 * l'utilisateur voit à l'écran. Deux sorties — CSV (téléchargement) et PDF
 * (page d'impression du navigateur, nouvel onglet).
 */
export function BoutonExport({ entite }: { entite: string }) {
  const parametres = useSearchParams();
  const [ouvert, setOuvert] = React.useState(false);
  const conteneur = React.useRef<HTMLDivElement>(null);

  // La pagination ne concerne pas l'export : on exporte toute la liste filtrée.
  const requete = React.useMemo(() => {
    const p = new URLSearchParams(parametres.toString());
    p.delete("page");
    const q = p.toString();
    return q ? `?${q}` : "";
  }, [parametres]);

  React.useEffect(() => {
    if (!ouvert) return;
    function surClic(e: MouseEvent) {
      if (conteneur.current && !conteneur.current.contains(e.target as Node)) setOuvert(false);
    }
    function surEchap(e: KeyboardEvent) {
      if (e.key === "Escape") setOuvert(false);
    }
    document.addEventListener("mousedown", surClic);
    document.addEventListener("keydown", surEchap);
    return () => {
      document.removeEventListener("mousedown", surClic);
      document.removeEventListener("keydown", surEchap);
    };
  }, [ouvert]);

  return (
    <div className="relative" ref={conteneur}>
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        className={cn(
          "inline-flex h-9.5 items-center gap-2 rounded-[var(--radius-md)] px-4 text-sm font-medium transition-colors",
          "border border-[var(--bordure-forte)] bg-[var(--surface)] text-[var(--texte)] hover:bg-[var(--surface-survol)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--anneau)]",
        )}
      >
        <Download className="size-4" aria-hidden />
        Exporter
        <ChevronDown className={cn("size-3.5 transition-transform", ouvert && "rotate-180")} aria-hidden />
      </button>

      {ouvert && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1.5 min-w-[11rem] overflow-hidden rounded-[var(--radius-md)] border border-[var(--bordure)] bg-[var(--surface)] py-1 shadow-[var(--shadow-flottant)]"
        >
          <a
            href={`/api/export/${entite}${requete}`}
            role="menuitem"
            onClick={() => setOuvert(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-[var(--texte-doux)] transition-colors hover:bg-[var(--surface-survol)] hover:text-[var(--texte)]"
          >
            <FileSpreadsheet className="size-4 text-[var(--succes-texte)]" aria-hidden />
            Fichier CSV (Excel)
          </a>
          <a
            href={`/impression/liste/${entite}${requete}`}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={() => setOuvert(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-[var(--texte-doux)] transition-colors hover:bg-[var(--surface-survol)] hover:text-[var(--texte)]"
          >
            <FileText className="size-4 text-[var(--accent)]" aria-hidden />
            Document PDF
          </a>
        </div>
      )}
    </div>
  );
}
