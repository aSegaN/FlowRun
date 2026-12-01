"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { TYPES_COMPTE, LIBELLE_TYPE_COMPTE } from "@/lib/validation-ventes";
import { creerCompte, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauCompte() {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerCompte, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden />
        Nouveau compte
      </Bouton>
    );
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte
        titre="Nouveau compte de trésorerie"
        action={
          <Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}>
            <X className="size-4" />
          </Bouton>
        }
      />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="libelle" libelle="Libellé" requis erreur={etat.erreurs?.libelle}>
              <Saisie required placeholder="Compte courant CBAO" />
            </Champ>
            <Champ nom="type" libelle="Type" erreur={etat.erreurs?.type}>
              <Liste name="type" defaultValue="BANQUE">
                {TYPES_COMPTE.map((t) => (
                  <option key={t} value={t}>
                    {LIBELLE_TYPE_COMPTE[t]}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="banque" libelle="Banque / opérateur" erreur={etat.erreurs?.banque}>
              <Saisie placeholder="CBAO, Orange Money…" />
            </Champ>
            <Champ nom="numeroCompte" libelle="Numéro de compte" erreur={etat.erreurs?.numeroCompte}>
              <Saisie spellCheck={false} />
            </Champ>
            <Champ
              nom="soldeInitial"
              libelle="Solde initial (F CFA)"
              aide="Solde du compte à la date de démarrage de FlowRun."
              erreur={etat.erreurs?.soldeInitial}
            >
              <Saisie type="number" min={0} step={1} defaultValue={0} />
            </Champ>
            <Champ nom="code" libelle="Code" aide="Vide = attribution automatique.">
              <Saisie spellCheck={false} placeholder="CPT-001" />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>
            Annuler
          </Bouton>
          <BoutonSoumettre>Créer le compte</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
