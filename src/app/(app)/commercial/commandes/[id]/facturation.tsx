"use client";

import * as React from "react";
import { useActionState } from "react";
import { Receipt } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Alerte } from "@/components/ui/champ";
import { formatMontant } from "@/lib/utils";
import { facturerCommande, type EtatAction } from "../../actions";

const ETAT_INITIAL: EtatAction = {};

/** Panneau de facturation d'une commande : totale ou acompte. */
export function PanneauFacturation({
  commandeId,
  totalTTC,
  delaiDefaut,
}: {
  commandeId: string;
  totalTTC: number;
  delaiDefaut: number;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [mode, setMode] = React.useState("TOTALE");
  const [pct, setPct] = React.useState(30);
  const [etat, action] = useActionState(facturerCommande.bind(null, commandeId), ETAT_INITIAL);
  const echeanceDefaut = new Date(Date.now() + delaiDefaut * 86400000).toISOString().slice(0, 10);

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <Receipt className="size-3.5" aria-hidden />
        Facturer
      </Bouton>
    );
  }

  return (
    <form action={action} className="w-full space-y-4 rounded-[var(--radius-lg)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-4">
      {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

      <Champ nom="mode" libelle="Type de facturation">
        <Liste name="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="TOTALE">Facture totale ({formatMontant(totalTTC)})</option>
          <option value="ACOMPTE">Facture d&apos;acompte</option>
        </Liste>
      </Champ>

      {mode === "ACOMPTE" && (
        <Champ
          nom="pourcentageAcompte"
          libelle="Pourcentage de l'acompte"
          aide={`Soit ${formatMontant(Math.round((totalTTC * pct) / 100))} TTC.`}
          erreur={etat.erreurs?.pourcentageAcompte}
        >
          <Saisie
            type="number"
            min={1}
            max={100}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value) || 0)}
          />
        </Champ>
      )}

      <Champ nom="dateEcheance" libelle="Échéance de règlement" erreur={etat.erreurs?.dateEcheance}>
        <Saisie type="date" defaultValue={echeanceDefaut} />
      </Champ>

      <div className="flex gap-2">
        <BoutonSoumettre libelleEnCours="Émission…">Émettre la facture</BoutonSoumettre>
        <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>
          Annuler
        </Bouton>
      </div>
    </form>
  );
}
