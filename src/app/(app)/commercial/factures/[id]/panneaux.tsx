"use client";

import * as React from "react";
import { useActionState } from "react";
import { Banknote, FileMinus } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Alerte } from "@/components/ui/champ";
import { formatMontant } from "@/lib/utils";
import { LIBELLE_MODE_PAIEMENT, MODES_PAIEMENT } from "@/lib/validation-ventes";
import { encaisserFacture, type EtatAction } from "@/app/(app)/finances/actions";
import { creerAvoir } from "../../actions";

const ETAT_INITIAL: EtatAction = {};

/** Enregistrer un encaissement imputé à la facture. */
export function PanneauEncaissement({
  factureId,
  resteAPayer,
  comptes,
}: {
  factureId: string;
  resteAPayer: number;
  comptes: { id: string; libelle: string }[];
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(encaisserFacture, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  if (comptes.length === 0) {
    return (
      <Alerte ton="info">
        Créez d&apos;abord un compte de trésorerie pour enregistrer les encaissements.
      </Alerte>
    );
  }

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <Banknote className="size-3.5" aria-hidden />
        Enregistrer un encaissement
      </Bouton>
    );
  }

  return (
    <form ref={formulaire} action={action} className="space-y-4">
      <input type="hidden" name="pieceVenteId" value={factureId} />
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Champ
          nom="montant"
          libelle="Montant reçu (F CFA)"
          aide={`Reste à payer : ${formatMontant(resteAPayer)}.`}
          requis
          erreur={etat.erreurs?.montant}
        >
          <Saisie type="number" min={1} step={1} defaultValue={resteAPayer} required />
        </Champ>
        <Champ nom="date" libelle="Date">
          <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
        </Champ>
        <Champ nom="compteId" libelle="Compte crédité" requis erreur={etat.erreurs?.compteId}>
          <Liste name="compteId" required defaultValue={comptes[0]?.id}>
            {comptes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.libelle}
              </option>
            ))}
          </Liste>
        </Champ>
        <Champ nom="modePaiement" libelle="Mode de règlement">
          <Liste name="modePaiement" defaultValue="VIREMENT">
            {MODES_PAIEMENT.map((m) => (
              <option key={m} value={m}>
                {LIBELLE_MODE_PAIEMENT[m]}
              </option>
            ))}
          </Liste>
        </Champ>
        <Champ nom="reference" libelle="Référence" aide="N° de chèque, référence mobile money…">
          <Saisie placeholder="CHQ 004512 / OM-884120" />
        </Champ>
      </div>

      <div className="flex gap-2">
        <BoutonSoumettre libelleEnCours="Enregistrement…">Valider l&apos;encaissement</BoutonSoumettre>
        <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>
          Annuler
        </Bouton>
      </div>
    </form>
  );
}

/** Émettre un avoir sur la facture. */
export function PanneauAvoir({ factureId, totalTTC }: { factureId: string; totalTTC: number }) {
  const [ouvert, setOuvert] = React.useState(false);
  const [mode, setMode] = React.useState("TOTAL");
  const [etat, action] = useActionState(creerAvoir.bind(null, factureId), ETAT_INITIAL);

  React.useEffect(() => {
    if (etat.ok) setOuvert(false);
  }, [etat.ok]);

  if (!ouvert) {
    return (
      <Bouton variante="discret" onClick={() => setOuvert(true)}>
        <FileMinus className="size-3.5" aria-hidden />
        Émettre un avoir
      </Bouton>
    );
  }

  return (
    <form action={action} className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-4">
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
      <Champ nom="motif" libelle="Motif de l'avoir" requis erreur={etat.erreurs?.motif}>
        <Saisie required placeholder="Remise commerciale, erreur de facturation, retour…" />
      </Champ>
      <Champ nom="mode" libelle="Portée">
        <Liste name="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="TOTAL">Avoir total ({formatMontant(totalTTC)})</option>
          <option value="PARTIEL">Avoir partiel</option>
        </Liste>
      </Champ>
      {mode === "PARTIEL" && (
        <Champ nom="montantTTC" libelle="Montant de l'avoir (TTC)" requis erreur={etat.erreurs?.montantTTC}>
          <Saisie type="number" min={1} max={totalTTC} step={1} required />
        </Champ>
      )}
      <div className="flex gap-2">
        <BoutonSoumettre variante="danger" libelleEnCours="Émission…">
          Émettre l&apos;avoir
        </BoutonSoumettre>
        <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>
          Annuler
        </Bouton>
      </div>
    </form>
  );
}
