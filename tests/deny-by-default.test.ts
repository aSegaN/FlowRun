import { describe, it, expect } from "vitest";
import { calculerModulesAccessibles } from "@/lib/session";

/**
 * CA-13 — Deny by default. Un utilisateur sans rôle n'accède qu'au noyau ; les
 * restrictions par module sont respectées ; le super admin garde tout.
 */
const modules = [
  { code: "administration", noyau: true, restrictions: [] },
  { code: "referentiels", noyau: true, restrictions: [] },
  { code: "commercial", noyau: false, restrictions: [] },
  { code: "qhse", noyau: false, restrictions: [{ roleId: "role-ops" }] }, // qhse restreint à role-ops
];

describe("calculerModulesAccessibles (CA-13)", () => {
  it("un utilisateur SANS rôle n'obtient que les modules noyau", () => {
    const acc = calculerModulesAccessibles(new Set(), modules, false);
    expect([...acc].sort()).toEqual(["administration", "referentiels"]);
    expect(acc.has("commercial")).toBe(false); // plus de fail-open
    expect(acc.has("qhse")).toBe(false);
  });

  it("un rôle non présent dans la liste de restriction ouvre le module", () => {
    // `restrictions` est une LISTE DE BLOCAGE : role-fin n'y figure pas pour qhse,
    // il ouvre donc qhse (et commercial, non restreint).
    const acc = calculerModulesAccessibles(new Set(["role-fin"]), modules, false);
    expect(acc.has("commercial")).toBe(true);
    expect(acc.has("qhse")).toBe(true);
  });

  it("un utilisateur n'ayant QUE le rôle bloqué n'ouvre pas le module restreint", () => {
    // qhse bloque role-ops ; un utilisateur n'ayant que role-ops n'a aucun rôle
    // « ouvert » sur qhse.
    const acc = calculerModulesAccessibles(new Set(["role-ops"]), modules, false);
    expect(acc.has("qhse")).toBe(false);
  });

  it("un rôle ouvert parmi d'autres suffit à ouvrir le module", () => {
    const acc = calculerModulesAccessibles(new Set(["role-ops", "role-fin"]), modules, false);
    expect(acc.has("qhse")).toBe(true); // role-fin n'est pas restreint sur qhse
  });

  it("le super administrateur obtient tous les modules actifs", () => {
    const acc = calculerModulesAccessibles(new Set(), modules, true);
    expect([...acc].sort()).toEqual(["administration", "commercial", "qhse", "referentiels"]);
  });
});
