"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Saisie, Liste } from "@/components/ui/champ";

/**
 * Barre de filtres pilotee par l'URL : l'etat vit dans la barre d'adresse,
 * donc une recherche se partage, se met en favori et survit au rechargement.
 */

function useMiseAJourUrl() {
  const router = useRouter();
  const chemin = usePathname();
  const parametres = useSearchParams();

  return React.useCallback(
    (modifications: Record<string, string | null>) => {
      const suivants = new URLSearchParams(parametres.toString());
      for (const [cle, valeur] of Object.entries(modifications)) {
        if (valeur === null || valeur === "") suivants.delete(cle);
        else suivants.set(cle, valeur);
      }
      // Toute modification de filtre ramene en premiere page.
      suivants.delete("page");
      const q = suivants.toString();
      router.replace(q ? `${chemin}?${q}` : chemin, { scroll: false });
    },
    [router, chemin, parametres],
  );
}

export function ChampRecherche({
  placeholder = "Rechercher…",
  className,
}: {
  placeholder?: string;
  className?: string;
}) {
  const parametres = useSearchParams();
  const majUrl = useMiseAJourUrl();
  const [valeur, setValeur] = React.useState(parametres.get("q") ?? "");
  const premierRendu = React.useRef(true);

  // Anti-rebond : on n'interroge le serveur qu'apres 300 ms de calme.
  React.useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    const minuteur = setTimeout(() => majUrl({ q: valeur.trim() || null }), 300);
    return () => clearTimeout(minuteur);
  }, [valeur, majUrl]);

  return (
    <div className={cn("relative min-w-0 flex-1 sm:max-w-xs", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--texte-faible)]"
        aria-hidden
      />
      <Saisie
        type="search"
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pr-8 pl-9"
      />
      {valeur && (
        <button
          type="button"
          onClick={() => setValeur("")}
          aria-label="Effacer la recherche"
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[var(--texte-faible)] transition-colors hover:text-[var(--texte)]"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function FiltreListe({
  nom,
  libelle,
  options,
  className,
}: {
  nom: string;
  libelle: string;
  options: { valeur: string; libelle: string }[];
  className?: string;
}) {
  const parametres = useSearchParams();
  const majUrl = useMiseAJourUrl();
  const valeur = parametres.get(nom) ?? "";

  return (
    <Liste
      aria-label={libelle}
      value={valeur}
      onChange={(e) => majUrl({ [nom]: e.target.value || null })}
      className={cn("w-auto min-w-[9.5rem]", className)}
    >
      <option value="">{libelle} : tous</option>
      {options.map((o) => (
        <option key={o.valeur} value={o.valeur}>
          {o.libelle}
        </option>
      ))}
    </Liste>
  );
}

export function BarreFiltres({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--bordure)] bg-[var(--surface)] p-2.5",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function BoutonReinitialiser({ actifs }: { actifs: boolean }) {
  const router = useRouter();
  const chemin = usePathname();
  if (!actifs) return null;
  return (
    <button
      type="button"
      onClick={() => router.replace(chemin, { scroll: false })}
      className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 text-[13px] font-medium text-[var(--texte-doux)] transition-colors hover:bg-[var(--surface-survol)] hover:text-[var(--texte)]"
    >
      <X className="size-3.5" aria-hidden />
      Réinitialiser
    </button>
  );
}
