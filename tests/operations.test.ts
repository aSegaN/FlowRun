import { describe, it, expect } from "vitest";
import {
  avancementParStatut, avancementProjet, transitionOtValide, exigeRapport,
  statutPvSigne, statutProjetSiteDepuisAvis, peutSignerPv,
  TYPES_ACTIVITE_INTERVENTION, LIBELLE_TYPE_ACTIVITE_INTERVENTION,
} from "@/lib/operations";
import { schemaActiviteIntervention } from "@/lib/validation-operations";
import { erreursDeChamps } from "@/lib/validation";

describe("avancement des activités", () => {
  it("force 100 % pour une activité faite, 0 % pour à faire", () => {
    expect(avancementParStatut("FAIT", 40)).toBe(100);
    expect(avancementParStatut("A_FAIRE", 80)).toBe(0);
  });

  it("borne l'avancement d'une activité en cours entre 0 et 99", () => {
    expect(avancementParStatut("EN_COURS", 50)).toBe(50);
    expect(avancementParStatut("EN_COURS", 150)).toBe(99);
    expect(avancementParStatut("BLOQUE", -5)).toBe(0);
  });

  it("déduit l'avancement projet comme moyenne des activités", () => {
    expect(avancementProjet([])).toBeNull();
    expect(avancementProjet([{ avancement: 0, statut: "FAIT" }, { avancement: 0, statut: "A_FAIRE" }])).toBe(50);
    expect(
      avancementProjet([
        { avancement: 0, statut: "FAIT" },
        { avancement: 50, statut: "EN_COURS" },
        { avancement: 0, statut: "A_FAIRE" },
      ]),
    ).toBe(50);
  });
});

describe("cycle de vie des ordres de travail", () => {
  it("autorise les transitions prévues", () => {
    expect(transitionOtValide("PLANIFIE", "EN_COURS")).toBe(true);
    expect(transitionOtValide("EN_COURS", "REALISE")).toBe(true);
    expect(transitionOtValide("REALISE", "CLOTURE")).toBe(true);
    expect(transitionOtValide("REALISE", "EN_COURS")).toBe(true);
  });

  it("refuse les transitions interdites", () => {
    expect(transitionOtValide("PLANIFIE", "REALISE")).toBe(false);
    expect(transitionOtValide("CLOTURE", "EN_COURS")).toBe(false);
    expect(transitionOtValide("ANNULE", "PLANIFIE")).toBe(false);
  });

  it("exige un rapport pour passer à réalisé", () => {
    expect(exigeRapport("REALISE")).toBe(true);
    expect(exigeRapport("EN_COURS")).toBe(false);
  });
});

describe("PV de réception", () => {
  it("passe à SIGNE si tout est accepté sans réserve", () => {
    expect(statutPvSigne(["ACCEPTE", "ACCEPTE"], 0)).toBe("SIGNE");
  });

  it("passe à RESERVE dès qu'une réserve est ouverte", () => {
    expect(statutPvSigne(["ACCEPTE", "ACCEPTE"], 1)).toBe("RESERVE");
  });

  it("passe à RESERVE si un site est accepté avec réserve ou refusé", () => {
    expect(statutPvSigne(["ACCEPTE", "ACCEPTE_RESERVE"], 0)).toBe("RESERVE");
    expect(statutPvSigne(["REFUSE"], 0)).toBe("RESERVE");
  });

  it("répercute l'avis sur le statut du site de projet", () => {
    expect(statutProjetSiteDepuisAvis("ACCEPTE")).toBe("RECEPTIONNE");
    expect(statutProjetSiteDepuisAvis("ACCEPTE_RESERVE")).toBe("RESERVE");
    expect(statutProjetSiteDepuisAvis("REFUSE")).toBe("RESERVE");
  });

  it("ne signe qu'un PV en brouillon ou émis", () => {
    expect(peutSignerPv("BROUILLON")).toBe(true);
    expect(peutSignerPv("EMIS")).toBe(true);
    expect(peutSignerPv("SIGNE")).toBe(false);
  });
});

describe("journal des activités d'un ordre de travail", () => {
  it("couvre tous les types d'activité avec un libellé", () => {
    for (const t of TYPES_ACTIVITE_INTERVENTION) {
      expect(LIBELLE_TYPE_ACTIVITE_INTERVENTION[t]).toBeTruthy();
    }
  });

  it("accepte une activité minimale et applique les valeurs par défaut", () => {
    const r = schemaActiviteIntervention.parse({ libelle: "Pose du mât" });
    expect(r.type).toBe("AUTRE");
    expect(r.libelle).toBe("Pose du mât");
    expect(r.date).toBeInstanceOf(Date);
  });

  it("exige un libellé d'au moins deux caractères", () => {
    const r = schemaActiviteIntervention.safeParse({ libelle: "x" });
    expect(r.success).toBe(false);
    if (!r.success) expect(erreursDeChamps(r.error).libelle).toMatch(/activité/i);
  });

  it("refuse un type hors liste et une durée négative", () => {
    expect(schemaActiviteIntervention.safeParse({ libelle: "Test", type: "INCONNU" }).success).toBe(false);
    expect(schemaActiviteIntervention.safeParse({ libelle: "Test", duree: -2 }).success).toBe(false);
  });

  it("conserve la durée et l'intervenant quand ils sont fournis", () => {
    const r = schemaActiviteIntervention.parse({ libelle: "Mesures", type: "MESURE", duree: 3.5, intervenantId: "col_1" });
    expect(r.duree).toBe(3.5);
    expect(r.intervenantId).toBe("col_1");
  });
});
