"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { TYPES_MOUVEMENT_STOCK, LIBELLE_TYPE_MOUVEMENT_STOCK } from "@/lib/stocks";
import { creerMouvementStock, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauMouvementStock({
  articles,
  magasins,
  projets,
}: {
  articles: { id: string; libelle: string; unite: string }[];
  magasins: { id: string; libelle: string }[];
  projets: { id: string; nom: string }[];
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [type, setType] = React.useState("ENTREE");
  const [etat, action] = useActionState(creerMouvementStock, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (etat.ok) { formulaire.current?.reset(); setOuvert(false); } }, [etat.ok]);

  if (articles.length === 0 || magasins.length === 0) {
    return <Alerte ton="info">Créez au moins un article et un magasin avant d'enregistrer des mouvements.</Alerte>;
  }
  if (!ouvert) return <Bouton onClick={() => setOuvert(true)}><Plus className="size-4" aria-hidden />Nouveau mouvement</Bouton>;

  return (
    <Carte className="mb-4">
      <EnTeteCarte titre="Nouveau mouvement de stock" action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>} />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="type" libelle="Type">
              <Liste name="type" value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES_MOUVEMENT_STOCK.map((t) => (<option key={t} value={t}>{LIBELLE_TYPE_MOUVEMENT_STOCK[t]}</option>))}
              </Liste>
            </Champ>
            <Champ nom="articleId" libelle="Article" requis erreur={etat.erreurs?.articleId}>
              <Liste name="articleId" required defaultValue="">
                <option value="">— Choisir —</option>
                {articles.map((a) => (<option key={a.id} value={a.id}>{a.libelle}</option>))}
              </Liste>
            </Champ>
            <Champ nom="magasinId" libelle={type === "TRANSFERT" ? "Magasin source" : "Magasin"} requis erreur={etat.erreurs?.magasinId}>
              <Liste name="magasinId" required defaultValue="">
                <option value="">— Choisir —</option>
                {magasins.map((m) => (<option key={m.id} value={m.id}>{m.libelle}</option>))}
              </Liste>
            </Champ>
            {type === "TRANSFERT" && (
              <Champ nom="magasinDestId" libelle="Magasin destination" requis erreur={etat.erreurs?.magasinDestId}>
                <Liste name="magasinDestId" defaultValue="">
                  <option value="">— Choisir —</option>
                  {magasins.map((m) => (<option key={m.id} value={m.id}>{m.libelle}</option>))}
                </Liste>
              </Champ>
            )}
            <Champ nom="quantite" libelle={type === "AJUSTEMENT" ? "Quantité (+/-)" : "Quantité"} requis erreur={etat.erreurs?.quantite}>
              <Saisie type="number" step="any" required />
            </Champ>
            <Champ nom="date" libelle="Date">
              <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </Champ>
            {type === "ENTREE" && (
              <Champ nom="prixUnitaire" libelle="Prix unitaire (F CFA)" aide="Met à jour le prix moyen.">
                <Saisie type="number" min={0} step={1} />
              </Champ>
            )}
            {type === "SORTIE" && (
              <Champ nom="projetId" libelle="Projet (consommation)">
                <Liste name="projetId" defaultValue="">
                  <option value="">— Aucun —</option>
                  {projets.map((p) => (<option key={p.id} value={p.id}>{p.nom}</option>))}
                </Liste>
              </Champ>
            )}
            <Champ nom="motif" libelle="Motif / référence" pleineLargeur>
              <Saisie placeholder="Bon de sortie, intervention, approvisionnement…" />
            </Champ>
          </GrilleChamps>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Enregistrer</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
