/**
 * Moteur d'export CSV — pur, sans dépendance serveur, donc testable seul.
 *
 * Choix de format :
 *  - Séparateur point-virgule : c'est le séparateur de liste par défaut d'Excel
 *    en locale française ; une virgule éclaterait les montants « 1 250 000 »
 *    sur plusieurs colonnes.
 *  - BOM UTF-8 en tête : Excel ouvre alors le fichier en UTF-8 et les accents
 *    (é, è, à) s'affichent correctement, sans réglage manuel.
 *  - Échappement RFC 4180 : un champ contenant « ; », un guillemet, un retour
 *    à la ligne ou une espace de bord est encadré de guillemets, les guillemets
 *    internes étant doublés.
 *  - Fins de ligne CRLF, conformément à la RFC 4180.
 *
 * Les montants en francs CFA sont exportés en entiers bruts (sans séparateur de
 * milliers ni devise) pour qu'Excel les traite comme des nombres sommables ;
 * le formatage « 1 250 000 F CFA » reste réservé à l'affichage.
 */

export type ValeurCellule = string | number | null | undefined;

export type ColonneExport<T> = {
  entete: string;
  valeur: (ligne: T) => ValeurCellule;
};

const BOM = "﻿";
const SEPARATEUR = ";";
const FIN_LIGNE = "\r\n";

function echapper(valeur: ValeurCellule): string {
  const texte = valeur === null || valeur === undefined ? "" : String(valeur);
  if (/[";\n\r]/.test(texte) || /^\s|\s$/.test(texte)) {
    return `"${texte.replace(/"/g, '""')}"`;
  }
  return texte;
}

/** Sérialise des lignes en CSV selon les colonnes fournies. */
export function versCsv<T>(colonnes: ReadonlyArray<ColonneExport<T>>, lignes: readonly T[]): string {
  const entete = colonnes.map((c) => echapper(c.entete)).join(SEPARATEUR);
  const corps = lignes.map((ligne) =>
    colonnes.map((c) => echapper(c.valeur(ligne))).join(SEPARATEUR),
  );
  return BOM + [entete, ...corps].join(FIN_LIGNE) + FIN_LIGNE;
}

/**
 * Nom de fichier horodaté et nettoyé : « tiers_2026-11-28.csv ».
 * On retire ce qui gênerait un système de fichiers ou un en-tête HTTP.
 */
export function nomFichierExport(base: string, extension: string): string {
  const jour = new Date().toISOString().slice(0, 10);
  const propre = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${propre || "export"}_${jour}.${extension}`;
}
