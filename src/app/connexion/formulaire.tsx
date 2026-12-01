"use client";

import * as React from "react";
import { useActionState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { connexion, type EtatFormulaire } from "@/app/actions-auth";
import { Champ, Saisie, Alerte } from "@/components/ui/champ";
import { BoutonSoumettre } from "@/components/ui/bouton";

const ETAT_INITIAL: EtatFormulaire = {};

export function FormulaireConnexion({ messageSucces }: { messageSucces?: string }) {
  const [etat, action] = useActionState(connexion, ETAT_INITIAL);
  const [visible, setVisible] = React.useState(false);

  return (
    <form action={action} className="space-y-4" noValidate>
      {messageSucces && <Alerte ton="succes">{messageSucces}</Alerte>}
      {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

      <Champ nom="email" libelle="Adresse e-mail" requis erreur={etat.erreurs?.email}>
        <Saisie
          type="email"
          autoComplete="username"
          autoFocus
          required
          placeholder="prenom.nom@flownrg.sn"
          spellCheck={false}
        />
      </Champ>

      <Champ nom="motDePasse" libelle="Mot de passe" requis erreur={etat.erreurs?.motDePasse}>
        <div className="relative">
          <Saisie
            id="motDePasse"
            name="motDePasse"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            required
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-[var(--texte-faible)] transition-colors hover:text-[var(--texte)]"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Champ>

      <BoutonSoumettre taille="lg" className="w-full" libelleEnCours="Connexion…">
        Se connecter
      </BoutonSoumettre>
    </form>
  );
}
