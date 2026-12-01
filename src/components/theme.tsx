"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export const CLE_THEME = "flowrun-theme";
export type Theme = "clair" | "sombre" | "systeme";

/**
 * Script injecte avant la peinture : applique le theme memorise sans
 * clignotement au chargement. Reste minimal et sans dependance.
 */
export const SCRIPT_THEME = `(function(){try{var c=localStorage.getItem(${JSON.stringify(
  CLE_THEME,
)})||"systeme";var s=window.matchMedia("(prefers-color-scheme: dark)").matches;var t=c==="systeme"?(s?"sombre":"clair"):c;document.documentElement.setAttribute("data-theme",t);document.documentElement.dataset.themeChoisi=c;}catch(e){}})();`;

function appliquer(choix: Theme) {
  const sombreSysteme = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const effectif = choix === "systeme" ? (sombreSysteme ? "sombre" : "clair") : choix;
  document.documentElement.setAttribute("data-theme", effectif);
  document.documentElement.dataset.themeChoisi = choix;
}

export function SelecteurTheme({ className }: { className?: string }) {
  const [choix, setChoix] = React.useState<Theme>("systeme");
  const [monte, setMonte] = React.useState(false);

  React.useEffect(() => {
    const memorise = (localStorage.getItem(CLE_THEME) as Theme | null) ?? "systeme";
    setChoix(memorise);
    setMonte(true);

    // Suivre le systeme tant que l'utilisateur n'a pas choisi explicitement.
    const requete = window.matchMedia("(prefers-color-scheme: dark)");
    const surChangement = () => {
      if ((localStorage.getItem(CLE_THEME) as Theme | null) === "systeme") appliquer("systeme");
    };
    requete.addEventListener("change", surChangement);
    return () => requete.removeEventListener("change", surChangement);
  }, []);

  function changer(valeur: Theme) {
    setChoix(valeur);
    localStorage.setItem(CLE_THEME, valeur);
    appliquer(valeur);
  }

  const options: { valeur: Theme; libelle: string; Icone: typeof Sun }[] = [
    { valeur: "clair", libelle: "Theme clair", Icone: Sun },
    { valeur: "sombre", libelle: "Theme sombre", Icone: Moon },
    { valeur: "systeme", libelle: "Theme du systeme", Icone: Monitor },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Apparence"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[var(--radius-md)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-0.5",
        className,
      )}
    >
      {options.map(({ valeur, libelle, Icone }) => {
        const actif = monte && choix === valeur;
        return (
          <button
            key={valeur}
            type="button"
            role="radio"
            aria-checked={actif}
            aria-label={libelle}
            title={libelle}
            onClick={() => changer(valeur)}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-[var(--radius-sm)] transition-colors",
              actif
                ? "bg-[var(--surface)] text-[var(--texte)] shadow-[var(--shadow-carte)]"
                : "text-[var(--texte-faible)] hover:text-[var(--texte-doux)]",
            )}
          >
            <Icone className="size-3.5" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
