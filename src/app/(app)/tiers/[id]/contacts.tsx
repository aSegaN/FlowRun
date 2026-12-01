"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, Star, Trash2, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/divers";
import { creerContact, supprimerContact, type EtatAction } from "../actions";

type Contact = {
  id: string;
  civilite: string | null;
  nom: string;
  prenom: string | null;
  fonction: string | null;
  telephone: string | null;
  email: string | null;
  principal: boolean;
};

const ETAT_INITIAL: EtatAction = {};

export function PanneauContacts({
  tiersId,
  contacts,
  peutCreer,
  peutSupprimer,
}: {
  tiersId: string;
  contacts: Contact[];
  peutCreer: boolean;
  peutSupprimer: boolean;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerContact, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  // Referme et vide le formulaire quand l'ajout a reussi.
  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  return (
    <Carte>
      <EnTeteCarte
        titre="Contacts"
        description="Interlocuteurs rattaches a ce tiers. Le contact principal est repris par defaut sur les documents."
        action={
          peutCreer ? (
            <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert((o) => !o)}>
              {ouvert ? <X className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
              {ouvert ? "Fermer" : "Ajouter"}
            </Bouton>
          ) : undefined
        }
      />

      {ouvert && peutCreer && (
        <form ref={formulaire} action={action} className="border-b border-[var(--bordure)] bg-[var(--surface-douce)] px-5 py-4">
          <input type="hidden" name="tiersId" value={tiersId} />
          {etat.message && !etat.ok && (
            <Alerte ton="danger" className="mb-3">
              {etat.message}
            </Alerte>
          )}
          <GrilleChamps>
            <Champ nom="civilite" libelle="Civilite" erreur={etat.erreurs?.civilite}>
              <Liste defaultValue="">
                <option value="">—</option>
                <option value="M.">M.</option>
                <option value="Mme">Mme</option>
              </Liste>
            </Champ>
            <Champ nom="fonction" libelle="Fonction" erreur={etat.erreurs?.fonction}>
              <Saisie placeholder="Responsable achats" />
            </Champ>
            <Champ nom="prenom" libelle="Prenom" erreur={etat.erreurs?.prenom}>
              <Saisie />
            </Champ>
            <Champ nom="nom" libelle="Nom" requis erreur={etat.erreurs?.nom}>
              <Saisie required />
            </Champ>
            <Champ nom="telephone" libelle="Téléphone" erreur={etat.erreurs?.telephone}>
              <Saisie inputMode="tel" placeholder="77 123 45 67" />
            </Champ>
            <Champ nom="email" libelle="E-mail" erreur={etat.erreurs?.email}>
              <Saisie type="email" spellCheck={false} />
            </Champ>
          </GrilleChamps>
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--texte)]">
            <input type="checkbox" name="principal" className="size-4 accent-[var(--accent)]" />
            Contact principal
          </label>
          <div className="mt-4 flex justify-end">
            <BoutonSoumettre taille="sm" libelleEnCours="Ajout…">
              Ajouter le contact
            </BoutonSoumettre>
          </div>
        </form>
      )}

      {contacts.length === 0 ? (
        <CorpsCarte>
          <EtatVide
            titre="Aucun contact"
            description="Ajoutez les interlocuteurs pour les retrouver sur les devis et les factures."
          />
        </CorpsCarte>
      ) : (
        <ul className="divide-y divide-[var(--bordure)]">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--texte)]">
                  <span className="truncate">
                    {[c.civilite, c.prenom, c.nom].filter(Boolean).join(" ")}
                  </span>
                  {c.principal && (
                    <Badge ton="marque">
                      <Star className="size-3" aria-hidden />
                      Principal
                    </Badge>
                  )}
                </p>
                <p className="truncate text-[12px] text-[var(--texte-faible)]">
                  {[c.fonction, c.telephone, c.email].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
              {peutSupprimer && (
                <form action={supprimerContact.bind(null, c.id, tiersId)}>
                  <Bouton
                    type="submit"
                    variante="fantome"
                    taille="icone"
                    aria-label={`Supprimer le contact ${c.nom}`}
                    className="text-[var(--texte-faible)] hover:text-[var(--danger-texte)]"
                  >
                    <Trash2 className="size-4" />
                  </Bouton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}
