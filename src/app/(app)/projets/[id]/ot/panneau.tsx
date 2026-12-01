"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { creerOT, type EtatAction } from "../../operations-actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauCreationOT({
  projetId,
  sites,
  collaborateurs,
  prochainNumero,
}: {
  projetId: string;
  sites: { id: string; nom: string }[];
  collaborateurs: { id: string; nom: string }[];
  prochainNumero: string;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerOT, ETAT_INITIAL);

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden />
        Nouvel ordre de travail
      </Bouton>
    );
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte
        titre="Nouvel ordre de travail"
        description={`Numéro attribué à l'enregistrement (prochain : ${prochainNumero}).`}
        action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>}
      />
      <form action={action}>
        <input type="hidden" name="projetId" value={projetId} />
        <CorpsCarte className="space-y-4">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="objet" libelle="Objet de l'intervention" requis erreur={etat.erreurs?.objet} pleineLargeur>
              <Saisie required placeholder="Remplacement du régulateur de charge" />
            </Champ>
            <Champ nom="siteId" libelle="Site">
              <Liste name="siteId" defaultValue="">
                <option value="">— Non précisé —</option>
                {sites.map((s) => (<option key={s.id} value={s.id}>{s.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="responsableId" libelle="Intervenant">
              <Liste name="responsableId" defaultValue="">
                <option value="">— Non assigné —</option>
                {collaborateurs.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="datePlanifiee" libelle="Date planifiée">
              <Saisie type="date" />
            </Champ>
            <Champ nom="description" libelle="Travaux à réaliser" pleineLargeur>
              <Zone rows={3} placeholder="Détail des opérations, matériel, consignes de sécurité…" />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Créer l'ordre de travail</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
