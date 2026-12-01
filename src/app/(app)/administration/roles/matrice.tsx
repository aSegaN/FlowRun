"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { LIBELLE_ACTION, type Action } from "@/lib/catalogue";
import { cn } from "@/lib/utils";
import type { EtatAction } from "../actions";

export type GroupeRessources = {
  moduleCode: string;
  moduleLibelle: string;
  ressources: {
    code: string;
    libelle: string;
    permissions: { code: string; action: Action }[];
  }[];
};

const ETAT_INITIAL: EtatAction = {};

/**
 * Matrice ressources x actions. Les cases sont de vraies cases a cocher
 * nommees `permissions` : le formulaire fonctionne meme sans JavaScript, et
 * l'action serveur revalide l'ensemble de toute facon.
 */
export function MatricePermissions({
  action,
  role,
  groupes,
  permissionsInitiales,
  modifiable,
  creation,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  role?: { code: string; libelle: string; description: string | null; systeme: boolean };
  groupes: GroupeRessources[];
  permissionsInitiales: string[];
  modifiable: boolean;
  creation?: boolean;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const [choisies, setChoisies] = React.useState<Set<string>>(new Set(permissionsInitiales));

  function basculer(code: string) {
    setChoisies((actuelles) => {
      const suivantes = new Set(actuelles);
      if (suivantes.has(code)) suivantes.delete(code);
      else suivantes.add(code);
      return suivantes;
    });
  }

  function basculerModule(groupe: GroupeRessources, tout: boolean) {
    const codes = groupe.ressources.flatMap((r) => r.permissions.map((p) => p.code));
    setChoisies((actuelles) => {
      const suivantes = new Set(actuelles);
      for (const code of codes) {
        if (tout) suivantes.add(code);
        else suivantes.delete(code);
      }
      return suivantes;
    });
  }

  function basculerLigne(permissions: { code: string }[], tout: boolean) {
    setChoisies((actuelles) => {
      const suivantes = new Set(actuelles);
      for (const p of permissions) {
        if (tout) suivantes.add(p.code);
        else suivantes.delete(p.code);
      }
      return suivantes;
    });
  }

  const total = groupes.reduce(
    (s, g) => s + g.ressources.reduce((t, r) => t + r.permissions.length, 0),
    0,
  );

  return (
    <form action={soumettre} noValidate className="space-y-4">
      <Carte>
        <EnTeteCarte
          titre={creation ? "Nouveau role" : "Identification du role"}
          description={
            role?.systeme
              ? "Role systeme : le code et le libelle sont figes, les permissions restent ajustables."
              : undefined
          }
        />
        <CorpsCarte className="space-y-4">
          {etat.message && <Alerte ton={etat.ok ? "succes" : "danger"}>{etat.message}</Alerte>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Champ
              nom="code"
              libelle="Code"
              requis={creation}
              aide={creation ? "Majuscules, sans espace. Exemple : RESPONSABLE_SITE." : undefined}
              erreur={etat.erreurs?.code}
            >
              <Saisie
                defaultValue={role?.code ?? ""}
                readOnly={!creation}
                disabled={!creation}
                required={creation}
                spellCheck={false}
                className="font-mono"
              />
            </Champ>
            <Champ nom="libelle" libelle="Libelle" requis erreur={etat.erreurs?.libelle}>
              <Saisie
                defaultValue={role?.libelle ?? ""}
                required
                readOnly={role?.systeme}
                disabled={role?.systeme}
              />
            </Champ>
          </div>

          <Champ nom="description" libelle="Description" erreur={etat.erreurs?.description}>
            <Zone
              defaultValue={role?.description ?? ""}
              rows={2}
              disabled={!modifiable}
              placeholder="A quoi sert ce rôle, pour quel périmètre."
            />
          </Champ>
        </CorpsCarte>
      </Carte>

      <Carte>
        <EnTeteCarte
          titre="Permissions"
          description={`${choisies.size} permission${choisies.size > 1 ? "s" : ""} sur ${total}. Les permissions d'un module desactive restent memorisees mais sans effet.`}
        />

        <div className="divide-y divide-[var(--bordure)]">
          {groupes.map((groupe) => {
            const codesModule = groupe.ressources.flatMap((r) => r.permissions.map((p) => p.code));
            const actives = codesModule.filter((c) => choisies.has(c)).length;
            const toutes = actives === codesModule.length && codesModule.length > 0;

            return (
              <section key={groupe.moduleCode}>
                <div className="flex items-center justify-between gap-3 bg-[var(--surface-douce)] px-5 py-2.5">
                  <h3 className="text-[13px] font-semibold text-[var(--texte)]">
                    {groupe.moduleLibelle}
                    <span className="ml-2 font-normal text-[var(--texte-faible)]">
                      {actives}/{codesModule.length}
                    </span>
                  </h3>
                  {modifiable && (
                    <button
                      type="button"
                      onClick={() => basculerModule(groupe, !toutes)}
                      className="text-[12px] font-medium text-[var(--accent)] hover:underline"
                    >
                      {toutes ? "Tout retirer" : "Tout accorder"}
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-[var(--bordure)]">
                      {groupe.ressources.map((ressource) => {
                        const toutesLignes = ressource.permissions.every((p) => choisies.has(p.code));
                        return (
                          <tr key={ressource.code}>
                            <td className="w-64 px-5 py-2.5 align-middle">
                              <span className="block text-[13px] text-[var(--texte)]">
                                {ressource.libelle}
                              </span>
                              {modifiable && (
                                <button
                                  type="button"
                                  onClick={() => basculerLigne(ressource.permissions, !toutesLignes)}
                                  className="text-[11px] text-[var(--texte-faible)] hover:text-[var(--accent)] hover:underline"
                                >
                                  {toutesLignes ? "retirer tout" : "accorder tout"}
                                </button>
                              )}
                            </td>
                            <td className="px-5 py-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                {ressource.permissions.map((p) => {
                                  const actif = choisies.has(p.code);
                                  return (
                                    <label
                                      key={p.code}
                                      title={p.code}
                                      className={cn(
                                        "cursor-pointer rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                                        actif
                                          ? "border-[var(--accent)] bg-[var(--accent-doux)] text-[var(--accent)]"
                                          : "border-[var(--bordure-forte)] text-[var(--texte-faible)] hover:bg-[var(--surface-survol)]",
                                        !modifiable && "pointer-events-none opacity-70",
                                      )}
                                    >
                                      <input
                                        type="checkbox"
                                        name="permissions"
                                        value={p.code}
                                        checked={actif}
                                        onChange={() => basculer(p.code)}
                                        disabled={!modifiable}
                                        className="sr-only"
                                      />
                                      {LIBELLE_ACTION[p.action]}
                                    </label>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>

        {modifiable && (
          <PiedCarte>
            <Link href="/administration/roles">
              <Bouton variante="secondaire" type="button">
                Retour
              </Bouton>
            </Link>
            <BoutonSoumettre>{creation ? "Créer le rôle" : "Enregistrer les permissions"}</BoutonSoumettre>
          </PiedCarte>
        )}
      </Carte>
    </form>
  );
}
