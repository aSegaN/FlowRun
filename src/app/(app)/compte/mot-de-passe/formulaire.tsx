"use client";

import { useActionState } from "react";
import Link from "next/link";
import { changerMotDePasse, type EtatFormulaire } from "@/app/actions-auth";
import { Champ, Saisie, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";

const ETAT_INITIAL: EtatFormulaire = {};

export function FormulaireMotDePasse() {
  const [etat, action] = useActionState(changerMotDePasse, ETAT_INITIAL);

  return (
    <form action={action} noValidate>
      <Carte>
        <CorpsCarte className="space-y-4">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <Alerte ton="info">
            Au moins 10 caracteres, combinant trois types parmi minuscules, majuscules, chiffres et
            symboles. Le changement ferme vos autres sessions et vous demandera de vous reconnecter.
          </Alerte>

          <Champ nom="motDePasseActuel" libelle="Mot de passe actuel" requis erreur={etat.erreurs?.motDePasseActuel}>
            <Saisie type="password" autoComplete="current-password" required />
          </Champ>
          <Champ nom="nouveauMotDePasse" libelle="Nouveau mot de passe" requis erreur={etat.erreurs?.nouveauMotDePasse}>
            <Saisie type="password" autoComplete="new-password" required minLength={10} />
          </Champ>
          <Champ nom="confirmation" libelle="Confirmer le nouveau mot de passe" requis erreur={etat.erreurs?.confirmation}>
            <Saisie type="password" autoComplete="new-password" required minLength={10} />
          </Champ>
        </CorpsCarte>

        <PiedCarte>
          <Link href="/compte">
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre libelleEnCours="Modification…">Changer le mot de passe</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
