"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { saisirTemps, supprimerTemps, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauSaisieTemps({
  collaborateurs,
  projets,
}: {
  collaborateurs: { id: string; nom: string }[];
  projets: { id: string; nom: string }[];
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(saisirTemps, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) formulaire.current?.reset();
  }, [etat.ok]);

  if (!ouvert) {
    return <Bouton onClick={() => setOuvert(true)}><Plus className="size-4" aria-hidden />Saisir du temps</Bouton>;
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte
        titre="Saisie de temps"
        description="Suivi du temps passé par projet. Pas de valorisation monétaire : le coût projet reste alimenté par les dépenses et factures fournisseurs."
        action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>}
      />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          {etat.ok && etat.message && <Alerte ton="succes">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="collaborateurId" libelle="Collaborateur" requis erreur={etat.erreurs?.collaborateurId}>
              <Liste name="collaborateurId" required defaultValue="">
                <option value="">— Choisir —</option>
                {collaborateurs.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="projetId" libelle="Projet">
              <Liste name="projetId" defaultValue="">
                <option value="">— Hors projet —</option>
                {projets.map((p) => (<option key={p.id} value={p.id}>{p.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="date" libelle="Date" requis erreur={etat.erreurs?.date}>
              <Saisie type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
            </Champ>
            <Champ nom="duree" libelle="Durée (jours)" aide="0,5 = demi-journée." requis erreur={etat.erreurs?.duree}>
              <Saisie type="number" min={0.25} max={2} step={0.25} required defaultValue={1} />
            </Champ>
            <Champ nom="activite" libelle="Activité" pleineLargeur>
              <Saisie placeholder="Installation, maintenance, étude…" />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Fermer</Bouton>
          <BoutonSoumettre>Enregistrer</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}

export function BoutonSupprimerTemps({ id }: { id: string }) {
  return (
    <form action={supprimerTemps.bind(null, id)}>
      <Bouton type="submit" variante="fantome" taille="icone" aria-label="Supprimer" className="text-[var(--texte-faible)] hover:text-[var(--danger-texte)]">
        <Trash2 className="size-4" />
      </Bouton>
    </form>
  );
}
