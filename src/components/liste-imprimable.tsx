import { formatDateHeure } from "@/lib/utils";
import type { ColonneExport } from "@/lib/export";
import { BoutonImpression } from "./bouton-impression";

/**
 * Liste imprimable (→ PDF par le navigateur). Même choix que les documents de
 * vente : aucune bibliothèque PDF, une page HTML en paysage A4 que le
 * navigateur enregistre. Les colonnes sont celles du registre d'export, donc
 * le PDF et le CSV portent toujours les mêmes données.
 */

type Societe = {
  nomCommercial: string;
  ninea: string | null;
  rccm: string | null;
};

const groupeur = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

function cellule(valeur: string | number | null | undefined): { texte: string; numerique: boolean } {
  if (typeof valeur === "number") {
    return { texte: groupeur.format(valeur), numerique: true };
  }
  return { texte: valeur ?? "", numerique: false };
}

export function ListeImprimable<T>({
  titre,
  societe,
  colonnes,
  lignes,
}: {
  titre: string;
  societe: Societe;
  colonnes: ReadonlyArray<ColonneExport<T>>;
  lignes: readonly T[];
}) {
  return (
    <div className="liste-racine">
      <div className="barre-actions sans-impression">
        <BoutonImpression />
      </div>

      <div className="feuille">
        <header className="liste-entete">
          <div>
            <span className="marque-nom">{societe.nomCommercial}</span>
            <p className="emetteur-legal">
              {societe.ninea ? `NINEA ${societe.ninea}` : ""}
              {societe.rccm ? ` · RCCM ${societe.rccm}` : ""}
            </p>
          </div>
          <div className="liste-bloc">
            <h1 className="liste-titre">{titre}</h1>
            <p className="liste-meta">
              {lignes.length} ligne{lignes.length > 1 ? "s" : ""} · édité le {formatDateHeure(new Date())}
            </p>
          </div>
        </header>

        <table className="liste-table">
          <thead>
            <tr>
              {colonnes.map((c) => (
                <th key={c.entete}>{c.entete}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.length === 0 ? (
              <tr>
                <td colSpan={colonnes.length} className="vide">
                  Aucune ligne pour les filtres en cours.
                </td>
              </tr>
            ) : (
              lignes.map((ligne, i) => (
                <tr key={i}>
                  {colonnes.map((c) => {
                    const { texte, numerique } = cellule(c.valeur(ligne));
                    return (
                      <td key={c.entete} className={numerique ? "num" : undefined}>
                        {texte || "—"}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>

        <footer className="liste-pied">
          {societe.nomCommercial}
          {societe.ninea ? ` — NINEA ${societe.ninea}` : ""} · FlowRun
        </footer>
      </div>

      <StylesListe />
    </div>
  );
}

function StylesListe() {
  return (
    <style>{`
      .liste-racine { background: #525659; min-height: 100vh; padding: 24px 0 64px; }
      .barre-actions { max-width: 297mm; margin: 0 auto 16px; display: flex; justify-content: flex-end; padding: 0 8px; }
      .feuille {
        width: 297mm; min-height: 210mm; margin: 0 auto; background: #fff; color: #111827;
        padding: 14mm 14mm; box-shadow: 0 2px 20px rgba(0,0,0,.35);
        font-size: 9pt; line-height: 1.4; font-family: Inter, system-ui, sans-serif;
      }
      .liste-entete { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 2px solid #0F2C49; padding-bottom: 12px; }
      .marque-nom { font-size: 16pt; font-weight: 700; letter-spacing: -.02em; color: #0F2C49; }
      .emetteur-legal { margin-top: 2px; font-size: 8pt; color: #6b7280; }
      .liste-bloc { text-align: right; }
      .liste-titre { font-size: 15pt; font-weight: 700; color: #0F2C49; }
      .liste-meta { margin-top: 2px; font-size: 8.5pt; color: #6b7280; }
      .liste-table { width: 100%; border-collapse: collapse; margin-top: 14px; }
      .liste-table thead th {
        background: #0F2C49; color: #fff; font-size: 7.5pt; text-transform: uppercase;
        letter-spacing: .03em; padding: 6px 7px; text-align: left; font-weight: 600; white-space: nowrap;
      }
      .liste-table tbody td {
        padding: 5px 7px; border-bottom: 1px solid #e5e7eb; vertical-align: top;
        font-variant-numeric: tabular-nums;
      }
      .liste-table tbody tr:nth-child(even) { background: #f7f9fc; }
      .liste-table td.num { text-align: right; white-space: nowrap; }
      .liste-table td.vide { text-align: center; color: #6b7280; padding: 24px; font-style: italic; }
      .liste-pied { margin-top: 20px; border-top: 1px solid #e5e7eb; padding-top: 8px; font-size: 7.5pt; color: #9ca3af; text-align: center; }

      @media print {
        .liste-racine { background: #fff; padding: 0; }
        .feuille { width: auto; min-height: auto; margin: 0; box-shadow: none; padding: 8mm; }
        .sans-impression { display: none !important; }
        .liste-table thead { display: table-header-group; }
        .liste-table tr { break-inside: avoid; }
        @page { size: A4 landscape; margin: 8mm; }
      }
    `}</style>
  );
}
