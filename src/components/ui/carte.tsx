import * as React from "react";
import { cn } from "@/lib/utils";

export function Carte({ className, ...reste }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("carte overflow-hidden", className)} {...reste} />;
}

export function EnTeteCarte({
  className,
  titre,
  description,
  action,
  ...reste
}: React.HTMLAttributes<HTMLDivElement> & {
  titre?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 border-b border-[var(--bordure)] px-5 py-4",
        className,
      )}
      {...reste}
    >
      <div className="min-w-0">
        {titre && <h2 className="text-[15px] leading-6 font-semibold text-[var(--texte)]">{titre}</h2>}
        {description && (
          <p className="mt-0.5 text-[13px] leading-5 text-[var(--texte-doux)]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CorpsCarte({ className, ...reste }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-4", className)} {...reste} />;
}

export function PiedCarte({ className, ...reste }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-2 border-t border-[var(--bordure)] bg-[var(--surface-douce)] px-5 py-3",
        className,
      )}
      {...reste}
    />
  );
}

/** Paire libelle / valeur, pour les pages de detail. */
export function Donnee({
  libelle,
  children,
  className,
  pleineLargeur,
}: {
  libelle: string;
  children: React.ReactNode;
  className?: string;
  pleineLargeur?: boolean;
}) {
  return (
    <div className={cn(pleineLargeur && "sm:col-span-2 lg:col-span-3", className)}>
      <dt className="text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">
        {libelle}
      </dt>
      <dd className="mt-1 text-sm text-[var(--texte)] break-words">{children ?? "—"}</dd>
    </div>
  );
}

export function ListeDonnees({ className, ...reste }: React.HTMLAttributes<HTMLDListElement>) {
  return (
    <dl
      className={cn("grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3", className)}
      {...reste}
    />
  );
}
