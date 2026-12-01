"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X, Banknote } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Alerte, Liste } from "@/components/ui/champ";
import { LIBELLE_MODE_PAIEMENT, MODES_PAIEMENT } from "@/lib/validation-ventes";
import { approuverDepense, rejeterDepense, payerDepense, type EtatAction } from "../actions";

/** Actions d'une dépense selon son statut (approuver, rejeter, payer). */
export function ActionsDepense({
  id,
  statut,
  peutValider,
  peutPayer,
  comptes,
}: {
  id: string;
  statut: string;
  peutValider: boolean;
  peutPayer: boolean;
  comptes: { id: string; libelle: string }[];
}) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState<string | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);
  const [paiement, setPaiement] = React.useState(false);

  async function lancer(cle: string, fn: () => Promise<EtatAction>) {
    setEnCours(cle);
    setErreur(null);
    const r = await fn();
    setEnCours(null);
    if (r?.message && !r.ok) setErreur(r.message);
    else router.refresh();
  }

  async function payer(formData: FormData) {
    setEnCours("pay");
    setErreur(null);
    const r = await payerDepense(id, {}, formData);
    setEnCours(null);
    if (r?.message && !r.ok) setErreur(r.message);
    else {
      setPaiement(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-2">
      {erreur && <Alerte ton="danger">{erreur}</Alerte>}

      {statut === "SOUMISE" && peutValider && (
        <div className="flex gap-2">
          <Bouton taille="sm" chargement={enCours === "app"} onClick={() => lancer("app", () => approuverDepense(id))}>
            <Check className="size-3.5" aria-hidden />
            Approuver
          </Bouton>
          <Bouton
            taille="sm"
            variante="discret"
            chargement={enCours === "rej"}
            onClick={() => lancer("rej", () => rejeterDepense(id))}
          >
            <X className="size-3.5" aria-hidden />
            Rejeter
          </Bouton>
        </div>
      )}

      {statut === "APPROUVEE" && peutPayer && !paiement && (
        <Bouton taille="sm" onClick={() => setPaiement(true)} disabled={comptes.length === 0}>
          <Banknote className="size-3.5" aria-hidden />
          Payer
        </Bouton>
      )}

      {statut === "APPROUVEE" && paiement && (
        <form action={payer} className="flex flex-wrap items-end gap-2">
          <label className="text-[12px] text-[var(--texte-doux)]">
            Compte
            <Liste name="compteId" required defaultValue={comptes[0]?.id} className="mt-1 h-8 text-[12.5px]">
              {comptes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.libelle}
                </option>
              ))}
            </Liste>
          </label>
          <label className="text-[12px] text-[var(--texte-doux)]">
            Mode
            <Liste name="modePaiement" defaultValue="VIREMENT" className="mt-1 h-8 text-[12.5px]">
              {MODES_PAIEMENT.map((m) => (
                <option key={m} value={m}>
                  {LIBELLE_MODE_PAIEMENT[m]}
                </option>
              ))}
            </Liste>
          </label>
          <Bouton type="submit" taille="sm" chargement={enCours === "pay"}>
            Confirmer le paiement
          </Bouton>
          <Bouton type="button" taille="sm" variante="secondaire" onClick={() => setPaiement(false)}>
            Annuler
          </Bouton>
        </form>
      )}
    </div>
  );
}
