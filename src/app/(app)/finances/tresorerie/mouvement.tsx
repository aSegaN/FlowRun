"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import {
  NATURES_MOUVEMENT, LIBELLE_NATURE_MOUVEMENT, MODES_PAIEMENT, LIBELLE_MODE_PAIEMENT,
} from "@/lib/validation-ventes";
import { creerMouvement, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauMouvement({
  comptes,
  tiers,
  projets,
}: {
  comptes: { id: string; libelle: string }[];
  tiers: { id: string; raisonSociale: string }[];
  projets: { id: string; nom: string }[];
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerMouvement, ETAT_INITIAL);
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
        Nouveau mouvement
      </Bouton>
    );
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte
        titre="Nouveau mouvement de trésorerie"
        description="Entrée ou sortie d'argent. Un encaissement de facture se saisit plutôt depuis la facture elle-même."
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
            <Champ nom="sens" libelle="Sens" requis erreur={etat.erreurs?.sens}>
              <Liste name="sens" defaultValue="ENTREE">
                <option value="ENTREE">Entrée (encaissement)</option>
                <option value="SORTIE">Sortie (décaissement)</option>
              </Liste>
            </Champ>
            <Champ nom="montant" libelle="Montant (F CFA)" requis erreur={etat.erreurs?.montant}>
              <Saisie type="number" min={1} step={1} required />
            </Champ>
            <Champ nom="date" libelle="Date">
              <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </Champ>
            <Champ nom="compteId" libelle="Compte" requis erreur={etat.erreurs?.compteId}>
              <Liste name="compteId" required defaultValue={comptes[0]?.id}>
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.libelle}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="nature" libelle="Nature">
              <Liste name="nature" defaultValue="AUTRE">
                {NATURES_MOUVEMENT.map((n) => (
                  <option key={n} value={n}>
                    {LIBELLE_NATURE_MOUVEMENT[n]}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="modePaiement" libelle="Mode">
              <Liste name="modePaiement" defaultValue="VIREMENT">
                {MODES_PAIEMENT.map((m) => (
                  <option key={m} value={m}>
                    {LIBELLE_MODE_PAIEMENT[m]}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="libelle" libelle="Libellé" requis erreur={etat.erreurs?.libelle} pleineLargeur>
              <Saisie required placeholder="Apport en compte, frais bancaires, virement interne…" />
            </Champ>
            <Champ nom="tiersId" libelle="Tiers (optionnel)">
              <Liste name="tiersId" defaultValue="">
                <option value="">— Aucun —</option>
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.raisonSociale}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="projetId" libelle="Projet (optionnel)">
              <Liste name="projetId" defaultValue="">
                <option value="">— Aucun —</option>
                {projets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="reference" libelle="Référence">
              <Saisie placeholder="N° pièce, référence bancaire…" />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>
            Annuler
          </Bouton>
          <BoutonSoumettre>Enregistrer</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
