"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, LogOut, UserRound, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/divers";

export function MenuUtilisateur({
  prenom,
  nom,
  email,
  roles,
  actionDeconnexion,
}: {
  prenom: string;
  nom: string;
  email: string;
  roles: string[];
  actionDeconnexion: () => Promise<void>;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const conteneur = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!ouvert) return;
    const surClicExterieur = (e: MouseEvent) => {
      if (conteneur.current && !conteneur.current.contains(e.target as Node)) setOuvert(false);
    };
    const surEchap = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    document.addEventListener("mousedown", surClicExterieur);
    document.addEventListener("keydown", surEchap);
    return () => {
      document.removeEventListener("mousedown", surClicExterieur);
      document.removeEventListener("keydown", surEchap);
    };
  }, [ouvert]);

  return (
    <div ref={conteneur} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        className={cn(
          "flex items-center gap-2 rounded-[var(--radius-md)] py-1 pr-2 pl-1 transition-colors",
          "hover:bg-[var(--surface-survol)]",
          ouvert && "bg-[var(--surface-survol)]",
        )}
      >
        <Avatar prenom={prenom} nom={nom} taille="sm" />
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-[11rem] truncate text-[13px] leading-4 font-medium text-[var(--texte)]">
            {prenom} {nom}
          </span>
          <span className="block max-w-[11rem] truncate text-[11px] leading-4 text-[var(--texte-faible)]">
            {roles[0] ?? "—"}
          </span>
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-[var(--texte-faible)]" aria-hidden />
      </button>

      {ouvert && (
        <div
          role="menu"
          className={cn(
            "glissement absolute right-0 z-50 mt-1.5 w-64 overflow-hidden rounded-[var(--radius-lg)]",
            "border border-[var(--bordure)] bg-[var(--surface)] shadow-[var(--shadow-flottant)]",
          )}
        >
          <div className="border-b border-[var(--bordure)] px-4 py-3">
            <p className="truncate text-[13px] font-medium text-[var(--texte)]">
              {prenom} {nom}
            </p>
            <p className="truncate text-[12px] text-[var(--texte-doux)]">{email}</p>
            {roles.length > 0 && (
              <p className="mt-1.5 text-[11.5px] leading-4 text-[var(--texte-faible)]">
                {roles.join(" · ")}
              </p>
            )}
          </div>

          <div className="p-1">
            <Link
              href="/compte"
              role="menuitem"
              onClick={() => setOuvert(false)}
              className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-[13px] text-[var(--texte)] transition-colors hover:bg-[var(--surface-survol)]"
            >
              <UserRound className="size-4 text-[var(--texte-faible)]" aria-hidden />
              Mon compte
            </Link>
            <Link
              href="/compte/mot-de-passe"
              role="menuitem"
              onClick={() => setOuvert(false)}
              className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-[13px] text-[var(--texte)] transition-colors hover:bg-[var(--surface-survol)]"
            >
              <KeyRound className="size-4 text-[var(--texte-faible)]" aria-hidden />
              Changer mon mot de passe
            </Link>
          </div>

          <form action={actionDeconnexion} className="border-t border-[var(--bordure)] p-1">
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left text-[13px] text-[var(--danger-texte)] transition-colors hover:bg-[var(--danger-fond)]"
            >
              <LogOut className="size-4" aria-hidden />
              Se deconnecter
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
