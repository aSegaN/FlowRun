/**
 * Génère `docs/PERMISSIONS.md` — la matrice rôle × permission — À PARTIR DU
 * CATALOGUE (source unique, AUD-008/AUD-009). À relancer après toute évolution
 * du RBAC : `npx tsx scripts/generer-permissions.ts`.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  MODULES, RESSOURCES, ROLES, ACTIONS, LIBELLE_ACTION, resoudrePermissions,
} from "../src/lib/catalogue";

const LETTRE: Record<string, string> = {
  lire: "L", creer: "C", modifier: "M", valider: "V", annuler: "A", exporter: "E", administrer: "★",
};

function sansAccent(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

async function principal() {
  const lignes: string[] = [];
  const horodatage = new Date().toISOString().slice(0, 10);

  lignes.push("# PERMISSIONS — matrice des rôles");
  lignes.push("");
  lignes.push("> **Document généré** par `scripts/generer-permissions.ts` depuis `src/lib/catalogue.ts`.");
  lignes.push("> Ne pas éditer à la main : relancer le générateur après toute évolution du RBAC.");
  lignes.push(`> Dernière génération : ${horodatage}.`);
  lignes.push("");
  lignes.push("Double verrou : un accès exige (1) que le **module** soit actif et non restreint,");
  lignes.push("et (2) que le rôle porte la **permission** `ressource.action`. Le super administrateur");
  lignes.push("a toutes les permissions. Légende des actions :");
  lignes.push("");
  lignes.push("| Lettre | Action |");
  lignes.push("|:---:|---|");
  for (const a of ACTIONS) lignes.push(`| ${LETTRE[a]} | ${sansAccent(LIBELLE_ACTION[a])} |`);
  lignes.push("");

  // --- Rôles ---
  lignes.push("## Rôles");
  lignes.push("");
  lignes.push("| Rôle | Code | Rang | Description |");
  lignes.push("|---|---|:---:|---|");
  for (const r of [...ROLES].sort((a, b) => a.rang - b.rang)) {
    lignes.push(`| ${r.libelle} | \`${r.code}\` | ${r.rang} | ${sansAccent(r.description)} |`);
  }
  lignes.push("");

  // Permissions résolues par rôle (une seule fois).
  const permsParRole = new Map(ROLES.map((r) => [r.code, new Set(resoudrePermissions(r.permissions))]));

  // --- Matrice d'accès module × rôle ---
  lignes.push("## Accès par module (✓ = au moins une permission)");
  lignes.push("");
  const enTete = ["Module", ...ROLES.map((r) => r.code)];
  lignes.push(`| ${enTete.join(" | ")} |`);
  lignes.push(`|${enTete.map(() => "---").join("|")}|`);
  for (const m of [...MODULES].sort((a, b) => a.rang - b.rang)) {
    const cellules = ROLES.map((r) => {
      const perms = permsParRole.get(r.code)!;
      const aAcces = RESSOURCES.filter((res) => res.moduleCode === m.code).some((res) =>
        res.actions.some((a) => perms.has(`${res.code}.${a}`)),
      );
      return aAcces ? "✓" : "·";
    });
    lignes.push(`| ${m.libelle} | ${cellules.join(" | ")} |`);
  }
  lignes.push("");

  // --- Détail par rôle : ressource → actions accordées ---
  lignes.push("## Détail par rôle");
  lignes.push("");
  for (const r of [...ROLES].sort((a, b) => a.rang - b.rang)) {
    const perms = permsParRole.get(r.code)!;
    lignes.push(`### ${r.libelle} (\`${r.code}\`) — ${perms.size} permissions`);
    lignes.push("");
    lignes.push("| Module | Ressource | Actions |");
    lignes.push("|---|---|---|");
    for (const m of [...MODULES].sort((a, b) => a.rang - b.rang)) {
      for (const res of RESSOURCES.filter((x) => x.moduleCode === m.code)) {
        const lettres = res.actions.filter((a) => perms.has(`${res.code}.${a}`)).map((a) => LETTRE[a]);
        if (lettres.length) lignes.push(`| ${m.libelle} | ${sansAccent(res.libelle)} | ${lettres.join(" ")} |`);
      }
    }
    lignes.push("");
  }

  const sortie = path.resolve("docs/PERMISSIONS.md");
  await fs.mkdir(path.dirname(sortie), { recursive: true });
  await fs.writeFile(sortie, lignes.join("\n") + "\n", "utf8");
  console.log(`Matrice générée : ${sortie} (${ROLES.length} rôles, ${RESSOURCES.length} ressources)`);
}

principal().catch((e) => {
  console.error("Échec de la génération :", e);
  process.exit(1);
});
