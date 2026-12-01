"use client";

import * as React from "react";
import * as Icones from "lucide-react";
import { Lock } from "lucide-react";
import { Carte } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";
import { Alerte } from "@/components/ui/champ";
import { cn } from "@/lib/utils";
import { basculerModule, basculerRestrictionModule, type EtatAction } from "../actions";

type ModuleVue = {
  id: string;
  code: string;
  libelle: string;
  description: string;
  icone: string;
  actif: boolean;
  noyau: boolean;
  dependances: string[];
  restrictions: string[]; // ids de roles
};

export function CarteModule({
  module,
  roles,
  modifiable,
}: {
  module: ModuleVue;
  roles: { id: string; code: string; libelle: string }[];
  modifiable: boolean;
}) {
  const [etat, setEtat] = React.useState<EtatAction | null>(null);
  const [enCours, setEnCours] = React.useState(false);
  const [restrictions, setRestrictions] = React.useState<Set<string>>(new Set(module.restrictions));

  const Icone =
    (Icones as unknown as Record<string, React.ComponentType<{ className?: string }>>)[module.icone] ??
    Icones.Box;

  async function basculer() {
    setEnCours(true);
    const reponse = await basculerModule(module.code);
    setEtat(reponse);
    setEnCours(false);
  }

  async function basculerRole(roleId: string) {
    const avant = new Set(restrictions);
    const suivant = new Set(restrictions);
    if (suivant.has(roleId)) suivant.delete(roleId);
    else suivant.add(roleId);
    setRestrictions(suivant);

    const reponse = await basculerRestrictionModule(module.id, roleId);
    if (!reponse.ok) {
      setRestrictions(avant);
      setEtat(reponse);
    } else {
      setEtat(null);
    }
  }

  const rolesRestreignables = roles.filter((r) => r.code !== "SUPER_ADMIN");

  return (
    <Carte className={cn(!module.actif && "opacity-80")}>
      <div className="flex items-start gap-4 p-5">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
            module.actif
              ? "bg-[var(--accent-doux)] text-[var(--accent)]"
              : "bg-[var(--surface-douce)] text-[var(--texte-faible)]",
          )}
        >
          <Icone className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[var(--texte)]">{module.libelle}</h2>
            {module.noyau && (
              <Badge ton="neutre">
                <Lock className="size-3" aria-hidden />
                Noyau
              </Badge>
            )}
            {module.actif ? <Badge ton="succes">Actif</Badge> : <Badge ton="neutre">Desactive</Badge>}
            {restrictions.size > 0 && module.actif && (
              <Badge ton="attention">
                Masque pour {restrictions.size} role{restrictions.size > 1 ? "s" : ""}
              </Badge>
            )}
          </div>

          <p className="mt-1.5 text-[13px] leading-5 text-[var(--texte-doux)]">{module.description}</p>

          {module.dependances.length > 0 && (
            <p className="mt-1.5 text-[12px] text-[var(--texte-faible)]">
              Depend de : {module.dependances.join(", ")}
            </p>
          )}
        </div>

        {modifiable && !module.noyau && (
          <button
            type="button"
            onClick={basculer}
            disabled={enCours}
            role="switch"
            aria-checked={module.actif}
            aria-label={`${module.actif ? "Desactiver" : "Activer"} le module ${module.libelle}`}
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
              module.actif ? "bg-[var(--accent)]" : "bg-[var(--bordure-forte)]",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]",
                module.actif ? "left-[22px]" : "left-0.5",
              )}
            />
          </button>
        )}
      </div>

      {etat?.message && (
        <div className="px-5 pb-4">
          <Alerte ton={etat.ok ? "succes" : "danger"}>{etat.message}</Alerte>
        </div>
      )}

      {modifiable && module.actif && !module.noyau && rolesRestreignables.length > 0 && (
        <div className="border-t border-[var(--bordure)] bg-[var(--surface-douce)] px-5 py-3.5">
          <p className="mb-2 text-[11.5px] font-medium tracking-wide text-[var(--texte-doux)] uppercase">
            Masquer ce module pour certains profils
          </p>
          <div className="flex flex-wrap gap-1.5">
            {rolesRestreignables.map((r) => {
              const masque = restrictions.has(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => basculerRole(r.id)}
                  aria-pressed={masque}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                    masque
                      ? "border-[var(--danger-texte)] bg-[var(--danger-fond)] text-[var(--danger-texte)]"
                      : "border-[var(--bordure-forte)] bg-[var(--surface)] text-[var(--texte-doux)] hover:bg-[var(--surface-survol)]",
                  )}
                >
                  {r.libelle}
                  {masque && " — masque"}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11.5px] leading-4 text-[var(--texte-faible)]">
            Un profil masque ne voit plus le module dans la navigation et ses actions sont refusées
            côté serveur. Les données déjà saisies restent intactes.
          </p>
        </div>
      )}
    </Carte>
  );
}
