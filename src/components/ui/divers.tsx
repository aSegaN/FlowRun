import * as React from "react";
import Link from "next/link";
import { ChevronRight, Inbox } from "lucide-react";
import { cn, initiales } from "@/lib/utils";

export function EnTetePage({
  titre,
  description,
  fil,
  actions,
  badge,
  className,
}: {
  titre: string;
  description?: React.ReactNode;
  fil?: { libelle: string; href?: string }[];
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6", className)}>
      {fil && fil.length > 0 && (
        <nav aria-label="Fil d'Ariane" className="mb-2">
          <ol className="flex flex-wrap items-center gap-1 text-[12.5px] text-[var(--texte-faible)]">
            {fil.map((element, index) => (
              <li key={`${element.libelle}-${index}`} className="flex items-center gap-1">
                {index > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
                {element.href ? (
                  <Link href={element.href} className="transition-colors hover:text-[var(--texte)]">
                    {element.libelle}
                  </Link>
                ) : (
                  <span className="text-[var(--texte-doux)]">{element.libelle}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="truncate text-[22px] leading-8 font-semibold text-[var(--texte)]">{titre}</h1>
            {badge}
          </div>
          {description && (
            <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-[var(--texte-doux)]">{description}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function EtatVide({
  titre,
  description,
  action,
  icone,
  className,
}: {
  titre: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icone?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-[var(--surface-douce)] text-[var(--texte-faible)]">
        {icone ?? <Inbox className="size-5" aria-hidden />}
      </div>
      <p className="text-sm font-medium text-[var(--texte)]">{titre}</p>
      {description && (
        <p className="mt-1 max-w-md text-[13px] leading-5 text-[var(--texte-doux)]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Avatar({
  prenom,
  nom,
  taille = "md",
  className,
}: {
  prenom?: string | null;
  nom?: string | null;
  taille?: "sm" | "md" | "lg";
  className?: string;
}) {
  const tailles = {
    sm: "size-7 text-[11px]",
    md: "size-9 text-[12.5px]",
    lg: "size-11 text-sm",
  }[taille];

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        "bg-[var(--primaire-doux)] text-[var(--primaire)]",
        tailles,
        className,
      )}
    >
      {initiales(prenom, nom)}
    </span>
  );
}

export function Separateur({ className }: { className?: string }) {
  return <hr className={cn("border-t border-[var(--bordure)]", className)} />;
}

/** Jeton monospace pour les numeros de piece et les codes. */
export function CodePiece({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[var(--radius-xs)] bg-[var(--surface-douce)] px-1.5 py-0.5",
        "font-mono text-[12px] tracking-tight text-[var(--texte-doux)]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Squelette({ className }: { className?: string }) {
  return <div className={cn("pulsation rounded-[var(--radius-sm)] bg-[var(--surface-survol)]", className)} />;
}
