"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variante = "primaire" | "secondaire" | "discret" | "fantome" | "danger" | "lien";
type Taille = "sm" | "md" | "lg" | "icone";

const VARIANTES: Record<Variante, string> = {
  primaire:
    "bg-[var(--primaire)] text-[var(--primaire-texte)] hover:bg-[var(--primaire-survol)] shadow-[var(--shadow-carte)] border border-transparent",
  secondaire:
    "bg-[var(--surface)] text-[var(--texte)] border border-[var(--bordure-forte)] hover:bg-[var(--surface-survol)]",
  discret:
    "bg-[var(--surface-douce)] text-[var(--texte-doux)] border border-transparent hover:bg-[var(--surface-survol)] hover:text-[var(--texte)]",
  fantome:
    "bg-transparent text-[var(--texte-doux)] border border-transparent hover:bg-[var(--surface-survol)] hover:text-[var(--texte)]",
  danger:
    "bg-[var(--danger-texte)] text-white border border-transparent hover:opacity-90",
  lien: "bg-transparent text-[var(--accent)] underline-offset-4 hover:underline p-0 h-auto border-0",
};

const TAILLES: Record<Taille, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-[var(--radius-sm)]",
  md: "h-9.5 px-4 text-sm gap-2 rounded-[var(--radius-md)]",
  lg: "h-11 px-5 text-[15px] gap-2 rounded-[var(--radius-md)]",
  icone: "h-9 w-9 p-0 rounded-[var(--radius-md)]",
};

export type ProprietesBouton = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  taille?: Taille;
  chargement?: boolean;
};

export const Bouton = React.forwardRef<HTMLButtonElement, ProprietesBouton>(function Bouton(
  { className, variante = "primaire", taille = "md", chargement, children, disabled, ...reste },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || chargement}
      className={cn(
        "inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors",
        "disabled:pointer-events-none disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--anneau)]",
        VARIANTES[variante],
        variante !== "lien" && TAILLES[taille],
        className,
      )}
      {...reste}
    >
      {chargement && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

/**
 * Bouton de soumission qui bascule en etat « en cours » pendant l'action
 * serveur. Hors <form>, useFormStatus renvoie simplement pending = false.
 */
export function BoutonSoumettre({
  children,
  libelleEnCours = "Enregistrement…",
  ...reste
}: ProprietesBouton & { libelleEnCours?: string }) {
  const { pending } = useFormStatus();
  return (
    <Bouton type="submit" chargement={pending} {...reste}>
      {pending ? libelleEnCours : children}
    </Bouton>
  );
}
