import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function CadreTableau({ className, ...reste }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("carte overflow-hidden", className)}>
      <div className="overflow-x-auto">{reste.children}</div>
    </div>
  );
}

export function Tableau({ className, ...reste }: React.TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-sm", className)} {...reste} />;
}

export function TeteTableau({ className, ...reste }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("border-b border-[var(--bordure)] bg-[var(--surface-douce)]", className)}
      {...reste}
    />
  );
}

export function CorpsTableau({ className, ...reste }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("divide-y divide-[var(--bordure)]", className)} {...reste} />;
}

export function LigneTableau({
  className,
  interactive,
  ...reste
}: React.HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }) {
  return (
    <tr
      className={cn(
        "transition-colors",
        interactive && "hover:bg-[var(--surface-survol)]",
        className,
      )}
      {...reste}
    />
  );
}

export function CelluleTete({
  className,
  aligneADroite,
  ...reste
}: React.ThHTMLAttributes<HTMLTableCellElement> & { aligneADroite?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-2.5 text-left text-[11.5px] font-semibold tracking-wide text-[var(--texte-doux)] uppercase whitespace-nowrap",
        aligneADroite && "text-right",
        className,
      )}
      {...reste}
    />
  );
}

export function Cellule({
  className,
  aligneADroite,
  ...reste
}: React.TdHTMLAttributes<HTMLTableCellElement> & { aligneADroite?: boolean }) {
  return (
    <td
      className={cn(
        "px-4 py-3 align-middle text-[13.5px] text-[var(--texte)]",
        aligneADroite && "text-right",
        className,
      )}
      {...reste}
    />
  );
}

/** En-tete cliquable qui pilote le tri par l'URL (?tri=champ&sens=asc). */
export function CelluleTriable({
  champ,
  libelle,
  triActuel,
  sensActuel,
  parametres,
  aligneADroite,
}: {
  champ: string;
  libelle: string;
  triActuel?: string;
  sensActuel?: string;
  /** Parametres courants a preserver dans le lien. */
  parametres: Record<string, string | undefined>;
  aligneADroite?: boolean;
}) {
  const actif = triActuel === champ;
  const prochainSens = actif && sensActuel === "asc" ? "desc" : "asc";
  const recherche = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur && cle !== "tri" && cle !== "sens" && cle !== "page") recherche.set(cle, valeur);
  }
  recherche.set("tri", champ);
  recherche.set("sens", prochainSens);

  return (
    <CelluleTete aligneADroite={aligneADroite}>
      <Link
        href={`?${recherche.toString()}`}
        scroll={false}
        className={cn(
          "inline-flex items-center gap-1 transition-colors hover:text-[var(--texte)]",
          actif && "text-[var(--texte)]",
          aligneADroite && "flex-row-reverse",
        )}
      >
        {libelle}
        {actif ? (
          sensActuel === "asc" ? (
            <ArrowUp className="size-3.5" aria-hidden />
          ) : (
            <ArrowDown className="size-3.5" aria-hidden />
          )
        ) : (
          <ChevronsUpDown className="size-3.5 opacity-40" aria-hidden />
        )}
      </Link>
    </CelluleTete>
  );
}

export function LigneVide({ colonnes, children }: { colonnes: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colonnes} className="px-4 py-14 text-center">
        {children}
      </td>
    </tr>
  );
}

/** Pagination serveur, pilotee par l'URL. */
export function Pagination({
  page,
  pages,
  total,
  parametres,
  libelleElement = "element",
  libellePluriel,
}: {
  page: number;
  pages: number;
  total: number;
  parametres: Record<string, string | undefined>;
  libelleElement?: string;
  /** A fournir quand le pluriel n'est pas un simple « s » (tiers, travaux…). */
  libellePluriel?: string;
}) {
  if (total === 0) return null;

  const lien = (p: number) => {
    const recherche = new URLSearchParams();
    for (const [cle, valeur] of Object.entries(parametres)) {
      if (valeur && cle !== "page") recherche.set(cle, valeur);
    }
    if (p > 1) recherche.set("page", String(p));
    const q = recherche.toString();
    return q ? `?${q}` : "?";
  };

  const libelle = total > 1 ? (libellePluriel ?? `${libelleElement}s`) : libelleElement;

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[var(--bordure)] bg-[var(--surface-douce)] px-4 py-3 sm:flex-row">
      <p className="text-[12.5px] text-[var(--texte-doux)]">
        <span className="font-medium text-[var(--texte)]">{total}</span> {libelle} · page {page} sur{" "}
        {pages}
      </p>
      <div className="flex items-center gap-1.5">
        <LienPage href={lien(page - 1)} desactive={page <= 1}>
          Précédent
        </LienPage>
        <LienPage href={lien(page + 1)} desactive={page >= pages}>
          Suivant
        </LienPage>
      </div>
    </div>
  );
}

function LienPage({
  href,
  desactive,
  children,
}: {
  href: string;
  desactive: boolean;
  children: React.ReactNode;
}) {
  const classes =
    "inline-flex h-8 items-center rounded-[var(--radius-sm)] border border-[var(--bordure-forte)] px-3 text-[13px] font-medium transition-colors";
  if (desactive) {
    return (
      <span className={cn(classes, "cursor-not-allowed text-[var(--texte-faible)] opacity-50")}>
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      scroll={false}
      className={cn(classes, "bg-[var(--surface)] text-[var(--texte)] hover:bg-[var(--surface-survol)]")}
    >
      {children}
    </Link>
  );
}
