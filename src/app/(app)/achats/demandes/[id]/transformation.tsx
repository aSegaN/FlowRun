"use client";

import * as React from "react";
import { useActionState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Alerte } from "@/components/ui/champ";
import { transformerEnCommandeF, type EtatAction } from "../../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauCommandeF({
  demandeId,
  fournisseurs,
  fournisseurActuel,
}: {
  demandeId: string;
  fournisseurs: { id: string; raisonSociale: string }[];
  fournisseurActuel: string | null;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(transformerEnCommandeF.bind(null, demandeId), ETAT_INITIAL);

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <ArrowRightLeft className="size-3.5" aria-hidden />
        Transformer en commande
      </Bouton>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}
      <Champ nom="fournisseurId" libelle="Fournisseur" requis erreur={etat.erreurs?.fournisseurId}>
        <Liste name="fournisseurId" required defaultValue={fournisseurActuel ?? ""}>
          <option value="">— Choisir —</option>
          {fournisseurs.map((f) => (
            <option key={f.id} value={f.id}>{f.raisonSociale}</option>
          ))}
        </Liste>
      </Champ>
      <Champ nom="reference" libelle="Référence du fournisseur" aide="N° de son devis, si disponible.">
        <Saisie spellCheck={false} />
      </Champ>
      <div className="flex gap-2">
        <BoutonSoumettre libelleEnCours="Création…">Créer la commande</BoutonSoumettre>
        <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
      </div>
    </form>
  );
}
