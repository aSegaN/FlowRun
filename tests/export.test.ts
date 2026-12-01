import { describe, it, expect } from "vitest";
import { versCsv, nomFichierExport, type ColonneExport } from "@/lib/export";

type Ligne = { nom: string; montant: number | null; note: string | null };

const colonnes: ColonneExport<Ligne>[] = [
  { entete: "Nom", valeur: (l) => l.nom },
  { entete: "Montant", valeur: (l) => l.montant },
  { entete: "Note", valeur: (l) => l.note },
];

describe("moteur CSV", () => {
  it("écrit le BOM UTF-8, le séparateur point-virgule et des fins de ligne CRLF", () => {
    const csv = versCsv(colonnes, [{ nom: "Alpha", montant: 1000, note: "ok" }]);
    expect(csv.startsWith("﻿")).toBe(true);
    const sansBom = csv.slice(1);
    expect(sansBom).toBe("Nom;Montant;Note\r\nAlpha;1000;ok\r\n");
  });

  it("exporte les montants en entiers bruts, sans séparateur de milliers", () => {
    const csv = versCsv(colonnes, [{ nom: "Grand", montant: 1250000, note: null }]);
    expect(csv).toContain("Grand;1250000;");
  });

  it("rend null et undefined comme des cellules vides", () => {
    const csv = versCsv(colonnes, [{ nom: "Vide", montant: null, note: null }]);
    expect(csv.slice(1)).toBe("Nom;Montant;Note\r\nVide;;\r\n");
  });

  it("encadre et double les guillemets d'un champ qui contient un point-virgule ou un guillemet", () => {
    const csv = versCsv(colonnes, [{ nom: 'A;B "C"', montant: 0, note: null }]);
    // « A;B "C" » → "A;B ""C""" (encadré, guillemets doublés)
    expect(csv).toContain('"A;B ""C""";0;');
  });

  it("encadre un champ contenant un retour à la ligne", () => {
    const csv = versCsv(colonnes, [{ nom: "Ligne1\nLigne2", montant: 0, note: null }]);
    expect(csv).toContain('"Ligne1\nLigne2";0;');
  });

  it("encadre un champ à espace de bord pour qu'elle ne soit pas rognée", () => {
    const csv = versCsv(colonnes, [{ nom: " marge", montant: 0, note: null }]);
    expect(csv).toContain('" marge";0;');
  });

  it("produit un en-tête seul quand il n'y a aucune ligne", () => {
    const csv = versCsv(colonnes, []);
    expect(csv.slice(1)).toBe("Nom;Montant;Note\r\n");
  });
});

describe("nom de fichier d'export", () => {
  it("translittère les accents, remplace les espaces et met en minuscules", () => {
    const nom = nomFichierExport("Clients et fournisseurs", "csv");
    expect(nom).toMatch(/^clients_et_fournisseurs_\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it("neutralise un titre vide ou non alphanumérique", () => {
    expect(nomFichierExport("***", "csv")).toMatch(/^export_\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
