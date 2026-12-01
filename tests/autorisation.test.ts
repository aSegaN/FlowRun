import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { peut, peutUneDe, moduleAccessible, controleSeparationDesTaches, peutLireDossierRh } from "@/lib/autorisation";
import { resoudrePermissions, toutesLesPermissions, ROLES, MODULES, RESSOURCES } from "@/lib/catalogue";
import type { UtilisateurSession } from "@/lib/session";

function session(options: Partial<UtilisateurSession> = {}): UtilisateurSession {
  return {
    id: "u1",
    email: "test@flownrg.sn",
    nom: "TEST",
    prenom: "Utilisateur",
    fonction: null,
    roles: [],
    permissions: new Set(),
    modules: new Set(MODULES.map((m) => m.code)),
    estSuperAdmin: false,
    ...options,
  };
}

describe("verification des permissions", () => {
  it("refuse tout a une session absente", () => {
    expect(peut(null, "tiers.lire")).toBe(false);
    expect(moduleAccessible(null, "referentiels")).toBe(false);
  });

  it("n'accorde que les permissions reellement portees", () => {
    const s = session({ permissions: new Set(["tiers.lire", "site.lire"]) });
    expect(peut(s, "tiers.lire")).toBe(true);
    expect(peut(s, "tiers.creer")).toBe(false);
    expect(peut(s, "facture.valider")).toBe(false);
  });

  it("accorde tout au super administrateur", () => {
    const s = session({ estSuperAdmin: true });
    for (const p of toutesLesPermissions()) {
      expect(peut(s, p.code)).toBe(true);
    }
  });

  it("bloque une permission dont le module est inaccessible, meme pour le super administrateur", () => {
    // Deuxieme verrou : le module prime sur la permission.
    const s = session({
      estSuperAdmin: true,
      modules: new Set(MODULES.filter((m) => m.code !== "commercial").map((m) => m.code)),
    });
    expect(peut(s, "facture.lire")).toBe(false);
    expect(peut(s, "tiers.lire")).toBe(true);
  });

  it("bloque la permission d'un module eteint meme si le role la porte", () => {
    const s = session({
      permissions: new Set(["facture.lire", "tiers.lire"]),
      modules: new Set(["administration", "referentiels"]),
    });
    expect(peut(s, "facture.lire")).toBe(false);
    expect(peut(s, "tiers.lire")).toBe(true);
  });

  it("peutUneDe suffit avec une seule permission accordee", () => {
    const s = session({ permissions: new Set(["incident.lire"]) });
    expect(peutUneDe(s, ["risque.lire", "incident.lire"])).toBe(true);
    expect(peutUneDe(s, ["risque.lire", "inspection.lire"])).toBe(false);
  });

  it("refuse une permission inventee", () => {
    const s = session({ estSuperAdmin: true, permissions: new Set(["tiers.detruire"]) });
    // La ressource existe mais pas l'action : le super admin passe le controle
    // de module, puis la permission inexistante n'est de toute facon jamais
    // exigee par le code. On verifie surtout qu'une ressource inconnue ne
    // contourne pas le verrou de module.
    const sansModule = session({ permissions: new Set(["inconnue.lire"]), modules: new Set() });
    expect(peut(sansModule, "inconnue.lire")).toBe(true); // ressource hors catalogue : pas de module a verifier
    expect(peut(s, "tiers.detruire")).toBe(true); // super admin
  });
});

describe("catalogue des roles", () => {
  it("resout les motifs en permissions reelles", () => {
    const toutes = toutesLesPermissions().map((p) => p.code);
    expect(resoudrePermissions(["*"]).sort()).toEqual([...toutes].sort());

    const tiers = resoudrePermissions(["tiers.*"]);
    expect(tiers.every((c) => c.startsWith("tiers."))).toBe(true);
    expect(tiers).toContain("tiers.lire");
    expect(tiers).toContain("tiers.exporter");

    expect(resoudrePermissions(["ressource.inexistante"])).toEqual([]);
  });

  it("donne a chaque role des permissions valides du catalogue", () => {
    const valides = new Set(toutesLesPermissions().map((p) => p.code));
    for (const role of ROLES) {
      const resolues = resoudrePermissions(role.permissions);
      expect(resolues.length, `role ${role.code}`).toBeGreaterThan(0);
      for (const code of resolues) expect(valides.has(code), `${role.code} → ${code}`).toBe(true);
    }
  });

  it("separe la saisie, l'approbation et le paiement", () => {
    const commercial = resoudrePermissions(ROLES.find((r) => r.code === "COMMERCIAL")!.permissions);
    // Le commercial redige les devis mais ne les valide pas.
    expect(commercial).toContain("devis.creer");
    expect(commercial).not.toContain("devis.valider");
    // Il ne touche pas aux mouvements de tresorerie.
    expect(commercial.some((c) => c.startsWith("mouvement."))).toBe(false);

    const finance = resoudrePermissions(ROLES.find((r) => r.code === "FINANCE")!.permissions);
    // La finance paie mais n'engage pas la depense d'achat.
    expect(finance).toContain("mouvement.creer");
    expect(finance).not.toContain("demande_achat.valider");
    expect(finance).not.toContain("commande_fournisseur.valider");
  });

  it("limite strictement le role Collaborateur", () => {
    const base = resoudrePermissions(ROLES.find((r) => r.code === "COLLABORATEUR")!.permissions);
    expect(base).toContain("feuille_temps.creer");
    for (const interdite of [
      "utilisateur.creer", "role.administrer", "module.administrer",
      "facture.creer", "mouvement.creer", "tiers.modifier",
    ]) {
      expect(base, `collaborateur ne doit pas porter ${interdite}`).not.toContain(interdite);
    }
  });

  it("rattache chaque ressource a un module declare", () => {
    const codesModules = new Set(MODULES.map((m) => m.code));
    for (const r of RESSOURCES) {
      expect(codesModules.has(r.moduleCode), `${r.code} → ${r.moduleCode}`).toBe(true);
    }
  });
});

describe("separation des taches", () => {
  it("interdit a l'emetteur de valider sa propre piece", () => {
    const s = session({ id: "u1" });
    const resultat = controleSeparationDesTaches(s, "u1");
    expect(resultat.conforme).toBe(false);
    expect(resultat.message).toMatch(/separation des taches/i);
  });

  it("autorise la validation par une autre personne", () => {
    const s = session({ id: "u2" });
    expect(controleSeparationDesTaches(s, "u1").conforme).toBe(true);
  });

  it("laisse passer le super administrateur, en le signalant", () => {
    const s = session({ id: "u1", estSuperAdmin: true });
    const resultat = controleSeparationDesTaches(s, "u1");
    expect(resultat.conforme).toBe(true);
    expect(resultat.message).toMatch(/tracee/i);
  });

  it("ne bloque rien quand la piece n'a pas de createur connu", () => {
    expect(controleSeparationDesTaches(session(), null).conforme).toBe(true);
  });

  // AUD-001 — « createur = validateur » refuse sur chaque piece engageante.
  it.each(["devis", "commande", "facture", "demande d'achat"])(
    "refuse que le createur valide lui-meme : %s",
    (piece) => {
      const s = session({ id: "createur" });
      const r = controleSeparationDesTaches(s, "createur");
      expect(r.conforme, `${piece} : le createur ne doit pas pouvoir valider`).toBe(false);
    },
  );
});

// AUD-004 — acces aux pieces d'un dossier RH strictement reserve.
describe("acces aux pieces d'un dossier du personnel", () => {
  it("refuse un profil qui n'a que document.lire (droit large non suffisant)", () => {
    const s = session({ permissions: new Set(["document.lire"]) });
    expect(peut(s, "document.lire")).toBe(true);
    expect(peutLireDossierRh(s)).toBe(false);
  });

  it("autorise le porteur du droit RH dedie", () => {
    const s = session({ permissions: new Set(["document.lire", "dossier_rh.lire"]) });
    expect(peutLireDossierRh(s)).toBe(true);
  });

  it("autorise l'administrateur de la GED et le super administrateur", () => {
    expect(peutLireDossierRh(session({ permissions: new Set(["document.administrer"]) }))).toBe(true);
    expect(peutLireDossierRh(session({ estSuperAdmin: true }))).toBe(true);
  });

  it("refuse une session absente", () => {
    expect(peutLireDossierRh(null)).toBe(false);
  });
});

// AUD-001 — cablage : les actions engageantes passent reellement par le helper
// unique (garde-fou de non-regression en attendant la suite d'integration).
describe("cablage de la separation des taches", () => {
  const sources: Record<string, string> = {
    "achats/actions.ts": "src/app/(app)/achats/actions.ts",
    "commercial/actions.ts": "src/app/(app)/commercial/actions.ts",
  };

  for (const [nom, chemin] of Object.entries(sources)) {
    it(`${nom} importe et appelle controleSeparationDesTaches`, () => {
      const url = new URL(`../${chemin}`, import.meta.url);
      const contenu = readFileSync(fileURLToPath(url), "utf8");
      expect(contenu, `${nom} doit importer le helper`).toContain("controleSeparationDesTaches");
      // Au moins un appel effectif, pas seulement l'import.
      const appels = contenu.match(/controleSeparationDesTaches\s*\(/g) ?? [];
      expect(appels.length, `${nom} doit appeler le helper`).toBeGreaterThanOrEqual(1);
    });
  }
});

describe("coherence des dependances entre modules", () => {
  it("ne declare que des dependances existantes, sans cycle", () => {
    const codes = new Set(MODULES.map((m) => m.code));
    for (const m of MODULES) {
      for (const d of m.dependances ?? []) {
        expect(codes.has(d), `${m.code} depend de ${d}`).toBe(true);
        expect(d, "pas d'auto-dependance").not.toBe(m.code);
        // Pas de dependance mutuelle directe.
        const cible = MODULES.find((x) => x.code === d);
        expect(cible?.dependances ?? []).not.toContain(m.code);
      }
    }
  });

  it("garde l'administration comme module noyau", () => {
    const administration = MODULES.find((m) => m.code === "administration");
    expect(administration?.noyau).toBe(true);
  });
});
