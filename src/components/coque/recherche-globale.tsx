"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";

type Resultat = {
  id: string;
  type: string;
  typeLibelle: string;
  titre: string;
  sousTitre: string | null;
  href: string;
};

/**
 * Recherche transverse. Interroge /api/recherche, qui applique les memes
 * controles de module et de permission que les pages : un utilisateur ne voit
 * jamais, meme en suggestion, une entite qu'il n'a pas le droit d'ouvrir.
 */
export function RechercheGlobale() {
  const router = useRouter();
  const [ouvert, setOuvert] = React.useState(false);
  const [requete, setRequete] = React.useState("");
  const [resultats, setResultats] = React.useState<Resultat[]>([]);
  const [chargement, setChargement] = React.useState(false);
  const [indexActif, setIndexActif] = React.useState(0);
  const conteneur = React.useRef<HTMLDivElement>(null);
  const champ = React.useRef<HTMLInputElement>(null);

  // Raccourci clavier : Cmd/Ctrl + K
  React.useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        champ.current?.focus();
        setOuvert(true);
      }
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  React.useEffect(() => {
    const surClicExterieur = (e: MouseEvent) => {
      if (conteneur.current && !conteneur.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", surClicExterieur);
    return () => document.removeEventListener("mousedown", surClicExterieur);
  }, []);

  React.useEffect(() => {
    const terme = requete.trim();
    if (terme.length < 2) {
      setResultats([]);
      setChargement(false);
      return;
    }
    setChargement(true);
    const controleur = new AbortController();
    const minuteur = setTimeout(async () => {
      try {
        const reponse = await fetch(`/api/recherche?q=${encodeURIComponent(terme)}`, {
          signal: controleur.signal,
        });
        if (!reponse.ok) throw new Error("echec");
        const donnees = (await reponse.json()) as { resultats: Resultat[] };
        setResultats(donnees.resultats);
        setIndexActif(0);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setResultats([]);
      } finally {
        setChargement(false);
      }
    }, 220);
    return () => {
      clearTimeout(minuteur);
      controleur.abort();
    };
  }, [requete]);

  function ouvrir(resultat: Resultat) {
    setOuvert(false);
    setRequete("");
    router.push(resultat.href);
  }

  function surTouche(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOuvert(false);
      champ.current?.blur();
      return;
    }
    if (resultats.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndexActif((i) => (i + 1) % resultats.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndexActif((i) => (i - 1 + resultats.length) % resultats.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const choisi = resultats[indexActif];
      if (choisi) ouvrir(choisi);
    }
  }

  const terme = requete.trim();

  return (
    <div ref={conteneur} className="relative w-full max-w-md">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--texte-faible)]"
        aria-hidden
      />
      <input
        ref={champ}
        type="text"
        value={requete}
        onChange={(e) => {
          setRequete(e.target.value);
          setOuvert(true);
        }}
        onFocus={() => setOuvert(true)}
        onKeyDown={surTouche}
        placeholder="Rechercher un client, un site, un projet…"
        aria-label="Recherche globale"
        className={cn(
          "h-9 w-full rounded-[var(--radius-md)] border border-[var(--bordure)] bg-[var(--surface-douce)]",
          "pr-14 pl-9 text-[13.5px] text-[var(--texte)] placeholder:text-[var(--texte-faible)]",
          "transition-colors outline-none",
          "focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_22%,transparent)]",
        )}
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-[var(--bordure-forte)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--texte-faible)] sm:block">
        ⌘K
      </kbd>

      {ouvert && terme.length >= 2 && (
        <div
          className={cn(
            "glissement absolute top-full left-0 z-50 mt-1.5 w-full overflow-hidden rounded-[var(--radius-lg)]",
            "border border-[var(--bordure)] bg-[var(--surface)] shadow-[var(--shadow-flottant)]",
          )}
        >
          {chargement && resultats.length === 0 && (
            <p className="flex items-center gap-2 px-4 py-3 text-[13px] text-[var(--texte-doux)]">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Recherche en cours…
            </p>
          )}
          {!chargement && resultats.length === 0 && (
            <p className="px-4 py-3 text-[13px] text-[var(--texte-doux)]">
              Aucun resultat pour « {terme} ».
            </p>
          )}
          {resultats.length > 0 && (
            <ul className="max-h-80 overflow-y-auto py-1">
              {resultats.map((r, index) => (
                <li key={`${r.type}-${r.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setIndexActif(index)}
                    onClick={() => ouvrir(r)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-2 text-left transition-colors",
                      index === indexActif && "bg-[var(--surface-survol)]",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] text-[var(--texte)]">{r.titre}</span>
                      {r.sousTitre && (
                        <span className="block truncate text-[12px] text-[var(--texte-faible)]">
                          {r.sousTitre}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-full bg-[var(--surface-douce)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--texte-faible)]">
                      {r.typeLibelle}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
