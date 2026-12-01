import * as React from "react";
import Link from "next/link";
import * as Icones from "lucide-react";
import { cn } from "@/lib/utils";

/** Tuile d'indicateur. Pas de decor : une valeur, son sens, son acces. */
export function TuileIndicateur({
  libelle,
  valeur,
  unite,
  precision,
  icone,
  href,
  ton = "neutre",
  className,
}: {
  libelle: string;
  valeur: React.ReactNode;
  unite?: string;
  precision?: React.ReactNode;
  icone?: string;
  href?: string;
  ton?: "neutre" | "marque" | "attention" | "danger" | "succes" | "info";
  className?: string;
}) {
  const Icone = icone
    ? (Icones as unknown as Record<string, React.ComponentType<{ className?: string }>>)[icone]
    : undefined;

  const tons = {
    neutre: "text-[var(--texte-faible)] bg-[var(--surface-douce)]",
    marque: "text-[var(--accent-contraste)] bg-[var(--accent-doux)]",
    attention: "text-[var(--attention-texte)] bg-[var(--attention-fond)]",
    danger: "text-[var(--danger-texte)] bg-[var(--danger-fond)]",
    succes: "text-[var(--succes-texte)] bg-[var(--succes-fond)]",
    info: "text-[var(--info-texte)] bg-[var(--info-fond)]",
  }[ton];

  const contenu = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12.5px] leading-5 font-medium text-[var(--texte-doux)]">{libelle}</p>
        {Icone && (
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)]", tons)}>
            <Icone className="size-3.5" />
          </span>
        )}
      </div>
      <p className="tabulaire mt-2.5 flex items-baseline gap-1.5">
        <span className="text-[26px] leading-8 font-semibold tracking-tight text-[var(--texte)]">
          {valeur}
        </span>
        {unite && <span className="text-[13px] font-medium text-[var(--texte-doux)]">{unite}</span>}
      </p>
      {precision && (
        <p className="mt-1 text-[12px] leading-5 text-[var(--texte-faible)]">{precision}</p>
      )}
    </>
  );

  const classes = cn("carte block p-4 transition-colors", href && "hover:bg-[var(--surface-survol)]", className);

  return href ? (
    <Link href={href} className={classes}>
      {contenu}
    </Link>
  ) : (
    <div className={classes}>{contenu}</div>
  );
}

/** Barre de repartition horizontale, lisible sans legende de couleur. */
export function BarreRepartition({
  lignes,
  total,
  formatValeur,
}: {
  lignes: { libelle: string; valeur: number; href?: string }[];
  total: number;
  /** Mise en forme de la valeur affichée (par défaut : le nombre brut). */
  formatValeur?: (valeur: number) => string;
}) {
  if (total === 0) return null;
  return (
    <ul className="space-y-2.5">
      {lignes.map((ligne) => {
        const part = total > 0 ? Math.round((ligne.valeur / total) * 100) : 0;
        const corps = (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[13px] text-[var(--texte)]">{ligne.libelle}</span>
              <span className="tabulaire shrink-0 text-[12.5px] text-[var(--texte-doux)]">
                {formatValeur ? formatValeur(ligne.valeur) : ligne.valeur}
                <span className="ml-1.5 text-[var(--texte-faible)]">{part} %</span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--surface-douce)]">
              <div
                className="h-full rounded-full bg-[var(--accent)]"
                style={{ width: `${Math.max(part, 2)}%` }}
              />
            </div>
          </>
        );
        return (
          <li key={ligne.libelle}>
            {ligne.href ? (
              <Link href={ligne.href} className="block rounded-[var(--radius-sm)] transition-opacity hover:opacity-80">
                {corps}
              </Link>
            ) : (
              corps
            )}
          </li>
        );
      })}
    </ul>
  );
}
