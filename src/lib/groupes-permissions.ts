import { MODULES, RESSOURCES, type Action } from "@/lib/catalogue";
import type { GroupeRessources } from "@/app/(app)/administration/roles/matrice";

/**
 * Regroupe les permissions disponibles par module puis par ressource, dans
 * l'ordre d'affichage des modules. Utilise par l'editeur de role.
 */
export function construireGroupesPermissions(
  permissions: { code: string; ressource: string; action: string; moduleCode: string }[],
): GroupeRessources[] {
  const parModule = new Map<string, GroupeRessources>();

  for (const moduleDef of [...MODULES].sort((a, b) => a.rang - b.rang)) {
    parModule.set(moduleDef.code, {
      moduleCode: moduleDef.code,
      moduleLibelle: moduleDef.libelle,
      ressources: [],
    });
  }

  for (const ressource of RESSOURCES) {
    const groupe = parModule.get(ressource.moduleCode);
    if (!groupe) continue;
    const lignes = permissions
      .filter((p) => p.ressource === ressource.code)
      .map((p) => ({ code: p.code, action: p.action as Action }));
    if (lignes.length === 0) continue;
    // Respecte l'ordre declare des actions dans le catalogue.
    lignes.sort(
      (a, b) => ressource.actions.indexOf(a.action) - ressource.actions.indexOf(b.action),
    );
    groupe.ressources.push({ code: ressource.code, libelle: ressource.libelle, permissions: lignes });
  }

  return [...parModule.values()].filter((g) => g.ressources.length > 0);
}
