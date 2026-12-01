"use client";

import * as React from "react";
import { Menu } from "lucide-react";
import { BarreLaterale } from "@/components/coque/barre-laterale";
import { SelecteurTheme } from "@/components/theme";
import { MenuUtilisateur } from "@/components/coque/menu-utilisateur";
import { RechercheGlobale } from "@/components/coque/recherche-globale";
import type { GroupeNavigation } from "@/lib/navigation";

export function Coque({
  groupes,
  utilisateur,
  actionDeconnexion,
  children,
}: {
  groupes: GroupeNavigation[];
  utilisateur: { prenom: string; nom: string; email: string; roles: string[] };
  actionDeconnexion: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [menuOuvert, setMenuOuvert] = React.useState(false);

  return (
    <div className="min-h-dvh">
      <BarreLaterale
        groupes={groupes}
        ouverte={menuOuvert}
        surFermer={() => setMenuOuvert(false)}
      />

      <div className="lg:pl-[260px]">
        <header className="sans-impression sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[var(--bordure)] bg-[color-mix(in_srgb,var(--surface)_88%,transparent)] px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOuvert(true)}
            aria-label="Ouvrir le menu"
            className="-ml-1 rounded-[var(--radius-md)] p-2 text-[var(--texte-doux)] transition-colors hover:bg-[var(--surface-survol)] hover:text-[var(--texte)] lg:hidden"
          >
            <Menu className="size-5" />
          </button>

          <RechercheGlobale />

          <div className="ml-auto flex items-center gap-2">
            <SelecteurTheme className="hidden sm:inline-flex" />
            <MenuUtilisateur {...utilisateur} actionDeconnexion={actionDeconnexion} />
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
