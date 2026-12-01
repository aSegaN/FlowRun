import { describe, it, expect } from "vitest";
import {
  montantXof, ninea, rccm, telephoneSenegal,
  schemaTiers, schemaProjet, schemaSite, schemaConnexion, schemaCollaborateur,
  erreursDeChamps, confidentialiteDossierRh,
} from "@/lib/validation";
import { formatMontant, formatMontantCompact, listeDepuisTexte, texteDepuisListe, normaliser } from "@/lib/utils";

describe("montants en francs CFA", () => {
  it("accepte un entier positif", () => {
    expect(montantXof.parse("1250000")).toBe(1_250_000);
    expect(montantXof.parse(0)).toBe(0);
  });

  it("refuse les centimes : le franc CFA ne se divise pas", () => {
    expect(montantXof.safeParse(1250.5).success).toBe(false);
    expect(montantXof.safeParse("99.99").success).toBe(false);
  });

  it("refuse un montant negatif ou hors limite", () => {
    expect(montantXof.safeParse(-1).success).toBe(false);
    expect(montantXof.safeParse(1e15).success).toBe(false);
  });
});

describe("identifiants senegalais", () => {
  it("valide un NINEA a 9 chiffres, suffixe etablissement facultatif", () => {
    expect(ninea.safeParse("013563590").success).toBe(true);
    expect(ninea.safeParse("013563590 1D1").success).toBe(true);
    expect(ninea.safeParse("12345").success).toBe(false);
    expect(ninea.safeParse("abcdefghi").success).toBe(false);
  });

  it("valide un RCCM au format OHADA", () => {
    expect(rccm.safeParse("SN.DKR.2026.A.46350").success).toBe(true);
    expect(rccm.safeParse("sn.dkr.2026.a.46350").success).toBe(true);
    expect(rccm.safeParse("SN-DKR-2026").success).toBe(false);
  });

  it("valide un telephone senegalais, avec ou sans indicatif", () => {
    for (const bon of ["77 615 34 24", "776153424", "+221 77 615 34 24", "77-615-34-24"]) {
      expect(telephoneSenegal.safeParse(bon).success, bon).toBe(true);
    }
    expect(telephoneSenegal.safeParse("123").success).toBe(false);
  });
});

describe("schema des tiers", () => {
  // Tiers minimal valide : un particulier (ni NINEA ni RCCM exige), avec e-mail
  // et personne a contacter, tous deux desormais obligatoires.
  const base = {
    natures: ["CLIENT"],
    raisonSociale: "Client Exemple",
    formeJuridique: "PARTICULIER",
    email: "contact@exemple.sn",
    contactNom: "Diallo",
  };

  it("accepte un tiers minimal et applique les valeurs par defaut", () => {
    const resultat = schemaTiers.parse(base);
    expect(resultat.pays).toBe("Senegal");
    expect(resultat.assujettiTva).toBe(true);
    expect(resultat.email).toBe("contact@exemple.sn");
    expect(resultat.contactNom).toBe("Diallo");
  });

  it("exige au moins une nature", () => {
    const resultat = schemaTiers.safeParse({ ...base, natures: [] });
    expect(resultat.success).toBe(false);
    if (!resultat.success) {
      expect(erreursDeChamps(resultat.error).natures).toMatch(/au moins une nature/i);
    }
  });

  it("exige une adresse e-mail et une personne a contacter", () => {
    const sansEmail = schemaTiers.safeParse({ ...base, email: "" });
    const sansContact = schemaTiers.safeParse({ ...base, contactNom: "" });
    expect(sansEmail.success).toBe(false);
    expect(sansContact.success).toBe(false);
  });

  it("rend NINEA et RCCM obligatoires pour une societe commerciale (SARL)", () => {
    const resultat = schemaTiers.safeParse({ ...base, formeJuridique: "SARL" });
    expect(resultat.success).toBe(false);
    if (!resultat.success) {
      const erreurs = erreursDeChamps(resultat.error);
      expect(erreurs.ninea).toMatch(/obligatoire/i);
      expect(erreurs.rccm).toMatch(/obligatoire/i);
    }
  });

  it("accepte une SARL avec NINEA et RCCM valides", () => {
    const resultat = schemaTiers.safeParse({
      ...base,
      formeJuridique: "SARL",
      ninea: "013563590",
      rccm: "SN.DKR.2026.A.46350",
    });
    expect(resultat.success).toBe(true);
  });

  it("n'exige pas de RCCM pour une association, mais le NINEA oui", () => {
    const sansNinea = schemaTiers.safeParse({ ...base, formeJuridique: "ASSOCIATION" });
    expect(sansNinea.success).toBe(false);
    const avecNinea = schemaTiers.safeParse({ ...base, formeJuridique: "ASSOCIATION", ninea: "013563590" });
    expect(avecNinea.success).toBe(true);
  });

  it("transforme une chaine vide en absence de valeur (champs facultatifs)", () => {
    const resultat = schemaTiers.parse({ ...base, ninea: "", sigle: "   " });
    expect(resultat.ninea).toBeNull();
    expect(resultat.sigle).toBeNull();
  });

  it("refuse un NINEA mal forme quand il est renseigne", () => {
    expect(schemaTiers.safeParse({ ...base, ninea: "pas-un-ninea" }).success).toBe(false);
  });

  it("refuse une adresse e-mail invalide", () => {
    expect(schemaTiers.safeParse({ ...base, email: "pas-un-email" }).success).toBe(false);
  });
});

describe("schema des projets", () => {
  it("accepte un projet minimal", () => {
    const p = schemaProjet.parse({ nom: "Projet test" });
    expect(p.statut).toBe("BROUILLON");
    expect(p.avancement).toBe(0);
    expect(p.sites).toEqual([]);
  });

  it("borne l'avancement entre 0 et 100", () => {
    expect(schemaProjet.safeParse({ nom: "Projet", avancement: 101 }).success).toBe(false);
    expect(schemaProjet.safeParse({ nom: "Projet", avancement: -5 }).success).toBe(false);
    expect(schemaProjet.parse({ nom: "Projet", avancement: 100 }).avancement).toBe(100);
  });

  it("refuse un statut hors liste", () => {
    expect(schemaProjet.safeParse({ nom: "Projet", statut: "TERMINE_PEUT_ETRE" }).success).toBe(false);
  });

  it("exige un nom d'au moins deux caracteres", () => {
    expect(schemaProjet.safeParse({ nom: "P" }).success).toBe(false);
    expect(schemaProjet.safeParse({ nom: "" }).success).toBe(false);
  });

  it("convertit les dates saisies en objets Date", () => {
    const p = schemaProjet.parse({ nom: "Projet", dateDebut: "2026-03-01" });
    expect(p.dateDebut).toBeInstanceOf(Date);
  });
});

describe("schema des sites", () => {
  it("borne les coordonnees GPS", () => {
    expect(schemaSite.safeParse({ nom: "Site", appartenance: "PROPRE", latitude: 91 }).success).toBe(false);
    expect(schemaSite.safeParse({ nom: "Site", appartenance: "PROPRE", longitude: -181 }).success).toBe(false);
    const ok = schemaSite.parse({ nom: "Site", appartenance: "PROPRE", latitude: 14.7892, longitude: -17.3214 });
    expect(ok.latitude).toBeCloseTo(14.7892);
  });

  it("exige un client quand le site n'appartient pas a FLOW NRG", () => {
    const sansClient = schemaSite.safeParse({ nom: "Pylone Malika", appartenance: "CLIENT" });
    expect(sansClient.success).toBe(false);
    if (!sansClient.success) {
      expect(erreursDeChamps(sansClient.error).clientId).toMatch(/client/i);
    }
    expect(schemaSite.safeParse({ nom: "Pylone Malika", appartenance: "CLIENT", clientId: "cli_123" }).success).toBe(true);
  });

  it("accepte un site propre sans client", () => {
    expect(schemaSite.safeParse({ nom: "Atelier FLOW NRG", appartenance: "PROPRE" }).success).toBe(true);
  });
});

describe("schema des collaborateurs", () => {
  // Un employe doit etre joignable : e-mail, telephone et adresse obligatoires.
  const base = {
    nom: "Sarr",
    prenom: "Ibrahima",
    email: "ibrahima.sarr@flownrg.sn",
    telephone: "77 615 34 24",
    adresse: "Pikine, Dakar",
  };

  it("accepte un employe complet et applique les valeurs par defaut", () => {
    const r = schemaCollaborateur.parse(base);
    expect(r.typeContrat).toBe("CDI");
    expect(r.salaire).toBe(0);
    expect(r.nombreEnfants).toBe(0);
    expect(r.email).toBe("ibrahima.sarr@flownrg.sn");
  });

  it("exige un e-mail, un telephone et une adresse", () => {
    expect(schemaCollaborateur.safeParse({ ...base, email: "" }).success).toBe(false);
    expect(schemaCollaborateur.safeParse({ ...base, telephone: "" }).success).toBe(false);
    expect(schemaCollaborateur.safeParse({ ...base, adresse: "" }).success).toBe(false);
  });

  it("refuse un telephone hors format senegalais", () => {
    expect(schemaCollaborateur.safeParse({ ...base, telephone: "123" }).success).toBe(false);
  });

  it("accepte un salaire mensuel et rejette les centimes", () => {
    expect(schemaCollaborateur.parse({ ...base, salaire: 450000 }).salaire).toBe(450000);
    expect(schemaCollaborateur.safeParse({ ...base, salaire: 450000.5 }).success).toBe(false);
  });

  it("retient les champs du dossier administratif", () => {
    const r = schemaCollaborateur.parse({
      ...base,
      situationFamiliale: "MARIE",
      nombreEnfants: 3,
      numeroCni: "1 234 1999 00123",
    });
    expect(r.situationFamiliale).toBe("MARIE");
    expect(r.nombreEnfants).toBe(3);
  });
});

describe("schema de connexion", () => {
  it("normalise l'adresse en minuscules et sans espaces", () => {
    const r = schemaConnexion.parse({ email: "  Admin@FlowNRG.SN ", motDePasse: "x" });
    expect(r.email).toBe("admin@flownrg.sn");
  });

  it("refuse une adresse invalide", () => {
    expect(schemaConnexion.safeParse({ email: "admin", motDePasse: "x" }).success).toBe(false);
  });
});

describe("formatage et utilitaires", () => {
  it("formate les montants a la francaise, sans decimale", () => {
    expect(formatMontant(1250000)).toMatch(/1\s?250\s?000\sF CFA/);
    expect(formatMontant(0)).toMatch(/^0\sF CFA$/);
    expect(formatMontant(null)).toMatch(/^0\sF CFA$/);
    expect(formatMontant(1250000, false)).not.toContain("F CFA");
  });

  it("abrege les grands montants", () => {
    expect(formatMontantCompact(46_200_000)).toBe("46,2 M");
    expect(formatMontantCompact(1_250_000_000)).toBe("1,3 Md");
    expect(formatMontantCompact(45_000)).toBe("45 k");
    expect(formatMontantCompact(-2_500_000)).toBe("-2,5 M");
  });

  it("convertit les listes stockees en texte", () => {
    expect(listeDepuisTexte("CLIENT,FOURNISSEUR")).toEqual(["CLIENT", "FOURNISSEUR"]);
    expect(listeDepuisTexte("")).toEqual([]);
    expect(listeDepuisTexte(null)).toEqual([]);
    expect(texteDepuisListe(["CLIENT", " PARTENAIRE "])).toBe("CLIENT,PARTENAIRE");
    expect(texteDepuisListe([])).toBe("");
  });

  it("normalise pour la recherche, accents compris", () => {
    expect(normaliser("Réhabilitation ÉLECTRIQUE")).toBe("rehabilitation electrique");
    expect(normaliser("  Thiès  ")).toBe("thies");
  });
});

// AUD-004 — plancher de confidentialite des pieces de dossier RH.
describe("confidentialite des pieces de dossier RH", () => {
  it("releve a C2 une piece RH classee C0 ou C1", () => {
    expect(confidentialiteDossierRh("collab-1", "C0")).toBe("C2");
    expect(confidentialiteDossierRh("collab-1", "C1")).toBe("C2");
  });

  it("ne degrade jamais une piece RH deja plus confidentielle", () => {
    expect(confidentialiteDossierRh("collab-1", "C2")).toBe("C2");
    expect(confidentialiteDossierRh("collab-1", "C3")).toBe("C3");
  });

  it("laisse inchangee une piece non rattachee a un collaborateur", () => {
    expect(confidentialiteDossierRh(null, "C1")).toBe("C1");
    expect(confidentialiteDossierRh(undefined, "C0")).toBe("C0");
  });
});
