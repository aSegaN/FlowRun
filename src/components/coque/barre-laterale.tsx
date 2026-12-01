"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icones from "lucide-react";
import { cn } from "@/lib/utils";
import { MarqueApplication } from "@/components/marque/logo";
import type { GroupeNavigation } from "@/lib/navigation";

function Icone({ nom, className }: { nom: string; className?: string }) {
  const Composant = (Icones as unknown as Record<string, React.ComponentType<{ className?: string }>>)[nom];
  if (!Composant) return <Icones.Circle className={className} aria-hidden />;
  return <Composant className={className} aria-hidden />;
}

export function BarreLaterale({
  groupes,
  ouverte,
  surFermer,
}: {
  groupes: GroupeNavigation[];
  ouverte: boolean;
  surFermer: () => void;
}) {
  const chemin = usePathname();

  const estActive = (href: string, prefixe?: boolean) => {
    if (href === "/") return chemin === "/";
    return prefixe ? chemin === href || chemin.startsWith(`${href}/`) : chemin === href;
  };

  return (
    <>
      {/* Voile mobile */}
      <div
        onClick={surFermer}
        aria-hidden
        className={cn(
          "fixed inset-0 z-30 bg-black/50 transition-opacity lg:hidden",
          ouverte ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col",
          "bg-[var(--barre-laterale)] transition-transform duration-200 ease-out",
          "lg:translate-x-0",
          ouverte ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/8 px-4">
          <Link href="/" className="min-w-0" onClick={surFermer}>
            <MarqueApplication variante="sombre" />
          </Link>
          <button
            type="button"
            onClick={surFermer}
            aria-label="Fermer le menu"
            className="rounded-[var(--radius-sm)] p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Icones.X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigation principale">
          {groupes.map((groupe) => (
            <div key={groupe.titre} className="mb-5 last:mb-0">
              <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-[0.12em] text-[var(--barre-laterale-titre)] uppercase">
                {groupe.titre}
              </p>
              <ul className="space-y-0.5">
                {groupe.entrees.map((entree) => {
                  const actif = estActive(entree.href, entree.prefixe);
                  const aVenir = Boolean(entree.phase);
                  return (
                    <li key={entree.href}>
                      <Link
                        href={entree.href}
                        onClick={surFermer}
                        aria-current={actif ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2",
                          "text-[13.5px] transition-colors",
                          actif
                            ? "bg-[var(--barre-laterale-actif)] font-medium text-white"
                            : "text-[var(--barre-laterale-texte)] hover:bg-white/6 hover:text-white",
                          aVenir && !actif && "opacity-55",
                        )}
                      >
                        {actif && (
                          <span
                            className="absolute top-1/2 -left-3 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[var(--accent-vif)]"
                            aria-hidden
                          />
                        )}
                        <Icone nom={entree.icone} className="size-[17px] shrink-0 opacity-85" />
                        <span className="min-w-0 flex-1 truncate">{entree.libelle}</span>
                        {aVenir && (
                          <span
                            title={`Livraison prévue en phase ${entree.phase}`}
                            className="shrink-0 rounded-full bg-white/8 px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wide text-white/55"
                          >
                            P{entree.phase}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/8 px-4 py-3">
          <p className="text-[10.5px] leading-4 text-white/60">
            FlowRun · socle v0.1
            <br />
            Données de démonstration
          </p>
        </div>
      </aside>
    </>
  );
}
