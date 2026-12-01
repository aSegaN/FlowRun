"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { CATEGORIES_ARTICLE, LIBELLE_CATEGORIE_ARTICLE } from "@/lib/stocks";
import { creerArticle, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};
const UNITES = ["U", "ml", "m2", "m3", "kg", "L", "sac", "lot", "boîte", "paire"];

export function PanneauArticle() {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerArticle, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (etat.ok) { formulaire.current?.reset(); setOuvert(false); } }, [etat.ok]);

  if (!ouvert) return <Bouton onClick={() => setOuvert(true)}><Plus className="size-4" aria-hidden />Nouvel article</Bouton>;

  return (
    <Carte className="mb-4">
      <EnTeteCarte titre="Nouvel article" action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>} />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="libelle" libelle="Libellé" requis erreur={etat.erreurs?.libelle} pleineLargeur>
              <Saisie required placeholder="Câble électrique 3G2.5" />
            </Champ>
            <Champ nom="code" libelle="Code" aide="Vide = automatique.">
              <Saisie spellCheck={false} />
            </Champ>
            <Champ nom="categorie" libelle="Catégorie">
              <Liste name="categorie" defaultValue="CONSOMMABLE">
                {CATEGORIES_ARTICLE.map((c) => (<option key={c} value={c}>{LIBELLE_CATEGORIE_ARTICLE[c]}</option>))}
              </Liste>
            </Champ>
            <Champ nom="unite" libelle="Unité">
              <Liste name="unite" defaultValue="U">
                {UNITES.map((u) => (<option key={u} value={u}>{u}</option>))}
              </Liste>
            </Champ>
            <Champ nom="stockMini" libelle="Stock minimum" aide="Seuil d'alerte.">
              <Saisie type="number" min={0} step="any" defaultValue={0} />
            </Champ>
            <Champ nom="prixMoyen" libelle="Prix moyen (F CFA)">
              <Saisie type="number" min={0} step={1} defaultValue={0} />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Créer l'article</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
