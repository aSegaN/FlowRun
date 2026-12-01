import { describe, it, expect } from "vitest";
import { joursOuvres, etatHabilitation } from "@/lib/rh";
import { criticite, niveauCriticite, actionEnRetard } from "@/lib/qhse";
import { effetSurSource, effetSurDestination, valoriser, sousLeSeuil, prixMoyenPondere } from "@/lib/stocks";

describe("RH — jours ouvrés", () => {
  it("compte les jours lundi-vendredi, bornes incluses", () => {
    // lundi 2026-11-30 au vendredi 2026-12-04 = 5 jours
    expect(joursOuvres(new Date("2026-11-30"), new Date("2026-12-04"))).toBe(5);
    // inclut un week-end : lundi au lundi suivant = 6 jours ouvrés
    expect(joursOuvres(new Date("2026-11-30"), new Date("2026-12-07"))).toBe(6);
  });

  it("ignore un week-end seul et une plage inversée", () => {
    // samedi + dimanche
    expect(joursOuvres(new Date("2026-12-05"), new Date("2026-12-06"))).toBe(0);
    expect(joursOuvres(new Date("2026-12-10"), new Date("2026-12-01"))).toBe(0);
    // un seul jour ouvré
    expect(joursOuvres(new Date("2026-12-01"), new Date("2026-12-01"))).toBe(1);
  });
});

describe("RH — état d'une habilitation", () => {
  const ref = new Date("2026-11-28");
  it("permanente sans date d'expiration", () => {
    expect(etatHabilitation(null, ref)).toBe("PERMANENTE");
  });
  it("valide, bientôt expirée, expirée", () => {
    expect(etatHabilitation(new Date("2027-06-01"), ref)).toBe("VALIDE");
    expect(etatHabilitation(new Date("2026-12-20"), ref)).toBe("BIENTOT");
    expect(etatHabilitation(new Date("2026-10-01"), ref)).toBe("EXPIREE");
  });
});

describe("QHSE — criticité et actions", () => {
  it("calcule la criticité bornée 1-5 par axe", () => {
    expect(criticite(3, 4)).toBe(12);
    expect(criticite(9, 9)).toBe(25);
    expect(criticite(0, 0)).toBe(1);
  });
  it("classe le niveau de criticité", () => {
    expect(niveauCriticite(2)).toBe("FAIBLE");
    expect(niveauCriticite(6)).toBe("MOYEN");
    expect(niveauCriticite(12)).toBe("ELEVE");
    expect(niveauCriticite(20)).toBe("MAJEUR");
  });
  it("détecte une action corrective en retard", () => {
    const passe = new Date("2026-11-01");
    const futur = new Date("2026-12-31");
    const ref = new Date("2026-11-28");
    expect(actionEnRetard(passe, "A_FAIRE", ref)).toBe(true);
    expect(actionEnRetard(passe, "FAITE", ref)).toBe(false);
    expect(actionEnRetard(futur, "A_FAIRE", ref)).toBe(false);
    expect(actionEnRetard(null, "A_FAIRE", ref)).toBe(false);
  });
});

describe("Stocks — mouvements et valorisation", () => {
  it("applique le bon signe selon le type", () => {
    expect(effetSurSource("ENTREE", 10)).toBe(10);
    expect(effetSurSource("SORTIE", 10)).toBe(-10);
    expect(effetSurSource("TRANSFERT", 10)).toBe(-10);
    expect(effetSurSource("AJUSTEMENT", -3)).toBe(-3);
    expect(effetSurDestination("TRANSFERT", 10)).toBe(10);
    expect(effetSurDestination("SORTIE", 10)).toBe(0);
  });

  it("valorise au prix moyen, sans négatif", () => {
    expect(valoriser(12, 2500)).toBe(30000);
    expect(valoriser(-5, 2500)).toBe(0);
  });

  it("déclenche l'alerte sous le seuil", () => {
    expect(sousLeSeuil(3, 5)).toBe(true);
    expect(sousLeSeuil(8, 5)).toBe(false);
    expect(sousLeSeuil(0, 0)).toBe(false); // pas de seuil défini
  });

  it("recalcule le prix moyen pondéré à l'entrée", () => {
    // 10 @ 1000 puis 10 @ 2000 → PMP 1500
    expect(prixMoyenPondere(10, 1000, 10, 2000)).toBe(1500);
    // premier achat : PMP = prix d'entrée
    expect(prixMoyenPondere(0, 0, 5, 3000)).toBe(3000);
  });
});
