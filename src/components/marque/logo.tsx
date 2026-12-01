import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Symbole « onde » FLOW NRG, redessine a la main pour l'interface.
 *
 * Les SVG vectorises de la charte pesent 30 a 107 Ko (sortie VTracer, tracee
 * depuis du matriciel) : trop lourds et non recolorables pour un element
 * affiche sur chaque ecran. Ce trace reprend la meme silhouette en 400 octets,
 * prend la couleur du texte courant et reste net a toutes les tailles.
 * Les lockups d'origine restent utilises tels quels sur la page de connexion
 * et les documents imprimes (public/marque).
 */
export function SymboleOnde({ className, epaisseur = 3 }: { className?: string; epaisseur?: number }) {
  return (
    <svg viewBox="0 0 112 40" fill="none" className={className} aria-hidden focusable="false">
      <path
        d="M4 20 H27 L32.5 23.5 L39 21 L45 5 L53 35 L60 15 L65.5 21 L71 20 H108"
        stroke="currentColor"
        strokeWidth={epaisseur}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Tuile carree : l'onde sur aplat navy, reprise de la tuile d'application. */
export function TuileMarque({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--radius-md)] bg-[var(--primaire)]",
        "size-9 shadow-[var(--shadow-carte)]",
        className,
      )}
    >
      <SymboleOnde className="w-6 text-[var(--accent-vif)]" epaisseur={3.5} />
    </span>
  );
}

/**
 * Mot-symbole FLOWNRG : le « O » est une cible, conformement au logo.
 * Rendu en SVG pour rester fidele quelle que soit la police disponible.
 */
export function MotSymbole({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline font-semibold tracking-tight", className)}>
      <span>FL</span>
      <span className="relative inline-flex items-center justify-center" aria-hidden>
        <svg viewBox="0 0 24 24" className="size-[0.95em] translate-y-[0.08em]" fill="none">
          <circle cx="12" cy="12" r="10.5" fill="currentColor" />
          <circle cx="12" cy="12" r="6.2" className="fill-[var(--surface)]" />
          <circle cx="12" cy="12" r="3.1" className="fill-[var(--accent-vif)]" />
        </svg>
        <span className="sr-only">O</span>
      </span>
      <span>WNRG</span>
    </span>
  );
}

/**
 * Bloc de marque de l'application : nom du produit (FlowRun) et rattachement
 * a l'entreprise (FLOW NRG). Le produit porte un nom distinct de la societe
 * pour qu'il reste identifiable dans la navigation, les e-mails et les
 * sauvegardes.
 */
export function MarqueApplication({
  variante = "clair",
  className,
  sousTitre = "FLOW NRG",
}: {
  variante?: "clair" | "sombre";
  className?: string;
  sousTitre?: string | null;
}) {
  const surSombre = variante === "sombre";
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
          surSombre ? "bg-white/10 ring-1 ring-white/15" : "bg-[var(--primaire)]",
        )}
      >
        <SymboleOnde className="w-[1.4rem] text-[var(--accent-vif)]" epaisseur={3.5} />
      </span>
      <span className="min-w-0 leading-tight">
        <span
          className={cn(
            "block truncate text-[15px] font-semibold tracking-tight",
            surSombre ? "text-white" : "text-[var(--texte)]",
          )}
        >
          FlowRun
        </span>
        {sousTitre && (
          <span
            className={cn(
              "block truncate text-[10.5px] font-medium tracking-[0.14em] uppercase",
              surSombre ? "text-white/60" : "text-[var(--texte-faible)]",
            )}
          >
            {sousTitre}
          </span>
        )}
      </span>
    </span>
  );
}
