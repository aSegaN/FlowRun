"use client";

import * as React from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { Saisie, Liste } from "@/components/ui/champ";
import { Bouton } from "@/components/ui/bouton";
import { formatMontant, cn } from "@/lib/utils";
import { calculerLigne, calculerPiece, type LigneSaisie } from "@/lib/ventes";

export type PrestationOption = {
  id: string;
  code: string;
  libelle: string;
  unite: string;
  prixUnitaire: number;
  tauxTva: number | null;
};

export type LigneEtat = LigneSaisie & {
  cle: string;
  prestationId: string | null;
  designation: string;
  description: string;
  unite: string;
};

function ligneVide(): LigneEtat {
  return {
    cle: crypto.randomUUID(),
    prestationId: null,
    designation: "",
    description: "",
    quantite: 1,
    unite: "U",
    prixUnitaire: 0,
    remisePct: 0,
    tauxTva: 0,
  };
}

/**
 * Éditeur de lignes d'une piece de vente. Les lignes sont serialisees en JSON
 * dans un champ cache `lignes` que l'action serveur relit ; les totaux sont
 * recalcules en direct avec le meme moteur que le serveur (src/lib/ventes.ts),
 * donc ce que l'utilisateur voit est exactement ce qui sera enregistre.
 */
export function EditeurLignes({
  prestations,
  assujettiTva,
  tauxTvaDefaut,
  lignesInitiales,
  erreur,
}: {
  prestations: PrestationOption[];
  assujettiTva: boolean;
  tauxTvaDefaut: number;
  lignesInitiales?: LigneEtat[];
  erreur?: string;
}) {
  const [lignes, setLignes] = React.useState<LigneEtat[]>(
    lignesInitiales && lignesInitiales.length > 0 ? lignesInitiales : [ligneVide()],
  );

  function maj(cle: string, champ: Partial<LigneEtat>) {
    setLignes((actuelles) => actuelles.map((l) => (l.cle === cle ? { ...l, ...champ } : l)));
  }

  function choisirPrestation(cle: string, prestationId: string) {
    const p = prestations.find((x) => x.id === prestationId);
    if (!p) {
      maj(cle, { prestationId: null });
      return;
    }
    maj(cle, {
      prestationId: p.id,
      designation: p.libelle,
      unite: p.unite,
      prixUnitaire: p.prixUnitaire,
      tauxTva: assujettiTva ? (p.tauxTva ?? tauxTvaDefaut) : 0,
    });
  }

  function ajouter() {
    setLignes((a) => [...a, ligneVide()]);
  }

  function supprimer(cle: string) {
    setLignes((a) => (a.length > 1 ? a.filter((l) => l.cle !== cle) : a));
  }

  const totaux = calculerPiece(lignes, assujettiTva);

  // Payload serialise pour l'action serveur.
  const payload = JSON.stringify(
    lignes
      .filter((l) => l.designation.trim() && l.quantite > 0)
      .map((l) => ({
        prestationId: l.prestationId,
        designation: l.designation,
        description: l.description || null,
        quantite: l.quantite,
        unite: l.unite,
        prixUnitaire: l.prixUnitaire,
        remisePct: l.remisePct,
        tauxTva: l.tauxTva,
      })),
  );

  return (
    <div className="space-y-3">
      <input type="hidden" name="lignes" value={payload} />

      {erreur && (
        <p role="alert" className="text-[12px] font-medium text-[var(--danger-texte)]">
          {erreur}
        </p>
      )}

      <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--bordure)]">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead className="border-b border-[var(--bordure)] bg-[var(--surface-douce)]">
            <tr className="text-left text-[11px] tracking-wide text-[var(--texte-doux)] uppercase">
              <th className="w-8 px-2 py-2.5"></th>
              <th className="px-2 py-2.5">Designation</th>
              <th className="w-20 px-2 py-2.5 text-right">Qte</th>
              <th className="w-20 px-2 py-2.5">Unité</th>
              <th className="w-32 px-2 py-2.5 text-right">P.U. HT</th>
              <th className="w-20 px-2 py-2.5 text-right">Rem. %</th>
              {assujettiTva && <th className="w-20 px-2 py-2.5 text-right">TVA %</th>}
              <th className="w-32 px-2 py-2.5 text-right">Total HT</th>
              <th className="w-8 px-2 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bordure)]">
            {lignes.map((l) => {
              const t = calculerLigne(l, assujettiTva);
              return (
                <tr key={l.cle} className="align-top">
                  <td className="px-2 py-2 text-[var(--texte-faible)]">
                    <GripVertical className="mt-2 size-4" aria-hidden />
                  </td>
                  <td className="px-2 py-2">
                    {prestations.length > 0 && (
                      <Liste
                        aria-label="Prestation du catalogue"
                        value={l.prestationId ?? ""}
                        onChange={(e) => choisirPrestation(l.cle, e.target.value)}
                        className="mb-1.5 h-8 text-[12.5px]"
                      >
                        <option value="">— Ligne libre —</option>
                        {prestations.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.libelle}
                          </option>
                        ))}
                      </Liste>
                    )}
                    <Saisie
                      aria-label="Designation"
                      value={l.designation}
                      onChange={(e) => maj(l.cle, { designation: e.target.value })}
                      placeholder="Designation de la ligne"
                      className="h-8 text-[13px]"
                    />
                    <input
                      value={l.description}
                      onChange={(e) => maj(l.cle, { description: e.target.value })}
                      placeholder="Description (optionnel)"
                      className="mt-1 w-full rounded-[var(--radius-sm)] border border-transparent bg-transparent px-2 py-1 text-[12px] text-[var(--texte-doux)] placeholder:text-[var(--texte-faible)] hover:border-[var(--bordure)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Saisie
                      type="number"
                      min={0}
                      step="any"
                      aria-label="Quantité"
                      value={l.quantite}
                      onChange={(e) => maj(l.cle, { quantite: Number(e.target.value) || 0 })}
                      className="h-8 text-right text-[13px] tabulaire"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Saisie
                      aria-label="Unité"
                      value={l.unite}
                      onChange={(e) => maj(l.cle, { unite: e.target.value })}
                      className="h-8 text-[13px]"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Saisie
                      type="number"
                      min={0}
                      step={1}
                      aria-label="Prix unitaire HT"
                      value={l.prixUnitaire}
                      onChange={(e) => maj(l.cle, { prixUnitaire: Number(e.target.value) || 0 })}
                      className="h-8 text-right text-[13px] tabulaire"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <Saisie
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      aria-label="Remise %"
                      value={l.remisePct}
                      onChange={(e) => maj(l.cle, { remisePct: Number(e.target.value) || 0 })}
                      className="h-8 text-right text-[13px] tabulaire"
                    />
                  </td>
                  {assujettiTva && (
                    <td className="px-2 py-2">
                      <Saisie
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        aria-label="Taux de TVA"
                        value={l.tauxTva}
                        onChange={(e) => maj(l.cle, { tauxTva: Number(e.target.value) || 0 })}
                        className="h-8 text-right text-[13px] tabulaire"
                      />
                    </td>
                  )}
                  <td className="px-2 py-2 text-right align-middle">
                    <span className="tabulaire text-[13px] font-medium text-[var(--texte)]">
                      {formatMontant(t.totalHT, false)}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => supprimer(l.cle)}
                      disabled={lignes.length <= 1}
                      aria-label="Supprimer la ligne"
                      className={cn(
                        "rounded p-1 text-[var(--texte-faible)] transition-colors hover:text-[var(--danger-texte)]",
                        lignes.length <= 1 && "cursor-not-allowed opacity-30",
                      )}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <Bouton type="button" variante="secondaire" taille="sm" onClick={ajouter}>
          <Plus className="size-3.5" aria-hidden />
          Ajouter une ligne
        </Bouton>

        <div className="w-full max-w-xs space-y-1.5 rounded-[var(--radius-lg)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-4">
          <div className="flex justify-between text-[13px]">
            <span className="text-[var(--texte-doux)]">Total HT</span>
            <span className="tabulaire font-medium text-[var(--texte)]">{formatMontant(totaux.totalHT)}</span>
          </div>
          {totaux.totalRemise > 0 && (
            <div className="flex justify-between text-[12.5px]">
              <span className="text-[var(--texte-faible)]">dont remise</span>
              <span className="tabulaire text-[var(--texte-doux)]">− {formatMontant(totaux.totalRemise)}</span>
            </div>
          )}
          {assujettiTva && (
            <div className="flex justify-between text-[13px]">
              <span className="text-[var(--texte-doux)]">TVA</span>
              <span className="tabulaire font-medium text-[var(--texte)]">{formatMontant(totaux.totalTva)}</span>
            </div>
          )}
          <div className="mt-1.5 flex justify-between border-t border-[var(--bordure)] pt-2 text-[15px]">
            <span className="font-semibold text-[var(--texte)]">Total TTC</span>
            <span className="tabulaire font-semibold text-[var(--accent)]">{formatMontant(totaux.totalTTC)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
