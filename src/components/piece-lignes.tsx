import { formatMontant, formatNombre } from "@/lib/utils";

type Ligne = {
  id: string;
  designation: string;
  description: string | null;
  quantite: number;
  unite: string;
  prixUnitaire: number;
  remisePct: number;
  tauxTva: number;
  totalHT: number;
};

type Piece = {
  assujettiTva: boolean;
  totalRemise: number;
  totalHT: number;
  totalTva: number;
  totalTTC: number;
};

/** Tableau des lignes + bloc de totaux, partagé par les pages de détail. */
export function PieceLignes({ lignes, piece }: { lignes: Ligne[]; piece: Piece }) {
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead className="border-b border-[var(--bordure)] bg-[var(--surface-douce)]">
            <tr className="text-left text-[11px] tracking-wide text-[var(--texte-doux)] uppercase">
              <th className="px-4 py-2.5">Designation</th>
              <th className="px-4 py-2.5 text-right">Qte</th>
              <th className="px-4 py-2.5 text-right">P.U. HT</th>
              <th className="px-4 py-2.5 text-right">Rem.</th>
              {piece.assujettiTva && <th className="px-4 py-2.5 text-right">TVA</th>}
              <th className="px-4 py-2.5 text-right">Total HT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bordure)]">
            {lignes.map((l) => (
              <tr key={l.id} className="align-top">
                <td className="px-4 py-3">
                  <span className="block text-[13.5px] font-medium text-[var(--texte)]">{l.designation}</span>
                  {l.description && (
                    <span className="mt-0.5 block text-[12px] text-[var(--texte-faible)]">{l.description}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap tabulaire text-[var(--texte-doux)]">
                  {formatNombre(l.quantite)} {l.unite}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap tabulaire text-[var(--texte-doux)]">
                  {formatMontant(l.prixUnitaire, false)}
                </td>
                <td className="px-4 py-3 text-right tabulaire text-[var(--texte-faible)]">
                  {l.remisePct > 0 ? `${formatNombre(l.remisePct)} %` : "—"}
                </td>
                {piece.assujettiTva && (
                  <td className="px-4 py-3 text-right tabulaire text-[var(--texte-faible)]">
                    {formatNombre(l.tauxTva)} %
                  </td>
                )}
                <td className="px-4 py-3 text-right whitespace-nowrap tabulaire font-medium text-[var(--texte)]">
                  {formatMontant(l.totalHT, false)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end border-t border-[var(--bordure)] px-4 py-4">
        <dl className="w-full max-w-xs space-y-1.5">
          <div className="flex justify-between text-[13px]">
            <dt className="text-[var(--texte-doux)]">Total HT</dt>
            <dd className="tabulaire font-medium text-[var(--texte)]">{formatMontant(piece.totalHT)}</dd>
          </div>
          {piece.totalRemise > 0 && (
            <div className="flex justify-between text-[12.5px]">
              <dt className="text-[var(--texte-faible)]">dont remise</dt>
              <dd className="tabulaire text-[var(--texte-doux)]">− {formatMontant(piece.totalRemise)}</dd>
            </div>
          )}
          {piece.assujettiTva && (
            <div className="flex justify-between text-[13px]">
              <dt className="text-[var(--texte-doux)]">TVA</dt>
              <dd className="tabulaire font-medium text-[var(--texte)]">{formatMontant(piece.totalTva)}</dd>
            </div>
          )}
          <div className="mt-1.5 flex justify-between border-t border-[var(--bordure)] pt-2 text-[15px]">
            <dt className="font-semibold text-[var(--texte)]">Total TTC</dt>
            <dd className="tabulaire font-semibold text-[var(--accent)]">{formatMontant(piece.totalTTC)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
