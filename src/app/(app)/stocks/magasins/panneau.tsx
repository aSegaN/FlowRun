"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { TYPES_MAGASIN, LIBELLE_TYPE_MAGASIN } from "@/lib/stocks";
import { creerMagasin, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauMagasin() {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerMagasin, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (etat.ok) { formulaire.current?.reset(); setOuvert(false); } }, [etat.ok]);

  if (!ouvert) return <Bouton onClick={() => setOuvert(true)}><Plus className="size-4" aria-hidden />Nouveau magasin</Bouton>;

  return (
    <Carte className="mb-4">
      <EnTeteCarte titre="Nouveau magasin" action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>} />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="libelle" libelle="Libellé" requis erreur={etat.erreurs?.libelle}>
              <Saisie required placeholder="Dépôt central Malika" />
            </Champ>
            <Champ nom="type" libelle="Type">
              <Liste name="type" defaultValue="DEPOT">
                {TYPES_MAGASIN.map((t) => (<option key={t} value={t}>{LIBELLE_TYPE_MAGASIN[t]}</option>))}
              </Liste>
            </Champ>
            <Champ nom="code" libelle="Code" aide="Vide = automatique.">
              <Saisie spellCheck={false} />
            </Champ>
            <Champ nom="adresse" libelle="Adresse / emplacement">
              <Saisie />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Créer le magasin</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
