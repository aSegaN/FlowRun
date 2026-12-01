"use client";

import * as React from "react";
import { useActionState } from "react";
import { Banknote } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Alerte } from "@/components/ui/champ";
import { formatMontant } from "@/lib/utils";
import { LIBELLE_MODE_PAIEMENT, MODES_PAIEMENT } from "@/lib/validation-ventes";
import { payerFournisseur, type EtatAction } from "../../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauPaiement({
  factureId,
  resteAPayer,
  comptes,
}: {
  factureId: string;
  resteAPayer: number;
  comptes: { id: string; libelle: string }[];
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(payerFournisseur, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  if (comptes.length === 0) {
    return <Alerte ton="info">Créez un compte de trésorerie pour enregistrer les paiements.</Alerte>;
  }

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <Banknote className="size-3.5" aria-hidden />
        Enregistrer un paiement
      </Bouton>
    );
  }

  return (
    <form ref={formulaire} action={action} className="space-y-4">
      <input type="hidden" name="pieceAchatId" value={factureId} />
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ nom="montant" libelle="Montant payé (F CFA)" aide={`Reste à payer : ${formatMontant(resteAPayer)}.`} requis erreur={etat.erreurs?.montant}>
          <Saisie type="number" min={1} step={1} defaultValue={resteAPayer} required />
        </Champ>
        <Champ nom="date" libelle="Date">
          <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
        </Champ>
        <Champ nom="compteId" libelle="Compte débité" requis erreur={etat.erreurs?.compteId}>
          <Liste name="compteId" required defaultValue={comptes[0]?.id}>
            {comptes.map((c) => (<option key={c.id} value={c.id}>{c.libelle}</option>))}
          </Liste>
        </Champ>
        <Champ nom="modePaiement" libelle="Mode de règlement">
          <Liste name="modePaiement" defaultValue="VIREMENT">
            {MODES_PAIEMENT.map((m) => (<option key={m} value={m}>{LIBELLE_MODE_PAIEMENT[m]}</option>))}
          </Liste>
        </Champ>
        <Champ nom="reference" libelle="Référence">
          <Saisie placeholder="N° de chèque, référence virement…" />
        </Champ>
      </div>
      <div className="flex gap-2">
        <BoutonSoumettre libelleEnCours="Enregistrement…">Valider le paiement</BoutonSoumettre>
        <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
      </div>
    </form>
  );
}
