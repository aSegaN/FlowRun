"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/divers";
import { formatDate } from "@/lib/utils";
import { TYPES_HABILITATION, LIBELLE_TYPE_HABILITATION, etatHabilitation } from "@/lib/rh";
import { ajouterHabilitation, supprimerHabilitation, type EtatAction } from "@/app/(app)/rh/actions";

const ETAT_INITIAL: EtatAction = {};

type Habilitation = {
  id: string;
  type: string;
  libelle: string;
  organisme: string | null;
  dateObtention: Date | null;
  dateExpiration: Date | null;
};

export function PanneauHabilitations({
  collaborateurId,
  habilitations,
  peutModifier,
}: {
  collaborateurId: string;
  habilitations: Habilitation[];
  peutModifier: boolean;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(ajouterHabilitation, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  return (
    <Carte>
      <EnTeteCarte
        titre="Habilitations et formations"
        description="Certifications, compétences et EPI, avec échéances."
        action={peutModifier ? (
          <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert((o) => !o)}>
            {ouvert ? <X className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
            {ouvert ? "Fermer" : "Ajouter"}
          </Bouton>
        ) : undefined}
      />

      {ouvert && peutModifier && (
        <form ref={formulaire} action={action} className="border-b border-[var(--bordure)] bg-[var(--surface-douce)] px-5 py-4">
          <input type="hidden" name="collaborateurId" value={collaborateurId} />
          {etat.message && !etat.ok && <Alerte ton="danger" className="mb-3">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="libelle" libelle="Libellé" requis erreur={etat.erreurs?.libelle}>
              <Saisie required placeholder="Habilitation électrique B1V" />
            </Champ>
            <Champ nom="type" libelle="Type">
              <Liste name="type" defaultValue="HABILITATION">
                {TYPES_HABILITATION.map((t) => (<option key={t} value={t}>{LIBELLE_TYPE_HABILITATION[t]}</option>))}
              </Liste>
            </Champ>
            <Champ nom="organisme" libelle="Organisme">
              <Saisie placeholder="APAVE, bureau de contrôle…" />
            </Champ>
            <Champ nom="dateObtention" libelle="Obtenue le">
              <Saisie type="date" />
            </Champ>
            <Champ nom="dateExpiration" libelle="Expire le" aide="Vide = permanente.">
              <Saisie type="date" />
            </Champ>
            <Champ nom="notes" libelle="Notes" pleineLargeur>
              <Zone rows={2} />
            </Champ>
          </GrilleChamps>
          <div className="mt-4 flex justify-end">
            <BoutonSoumettre taille="sm">Ajouter</BoutonSoumettre>
          </div>
        </form>
      )}

      {habilitations.length === 0 ? (
        <CorpsCarte>
          <EtatVide titre="Aucune habilitation" description="Enregistrez les certifications et compétences du collaborateur." />
        </CorpsCarte>
      ) : (
        <ul className="divide-y divide-[var(--bordure)]">
          {habilitations.map((h) => {
            const etatH = etatHabilitation(h.dateExpiration);
            return (
              <li key={h.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">{h.libelle}</span>
                  <span className="block text-[12px] text-[var(--texte-faible)]">
                    {LIBELLE_TYPE_HABILITATION[h.type]}{h.organisme ? ` · ${h.organisme}` : ""}
                    {h.dateExpiration ? ` · expire le ${formatDate(h.dateExpiration)}` : " · permanente"}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {etatH === "EXPIREE" && <Badge ton="danger">Expirée</Badge>}
                  {etatH === "BIENTOT" && <Badge ton="attention">Bientôt</Badge>}
                  {etatH === "VALIDE" && <Badge ton="succes">Valide</Badge>}
                  {peutModifier && (
                    <form action={supprimerHabilitation.bind(null, h.id, collaborateurId)}>
                      <Bouton type="submit" variante="fantome" taille="icone" aria-label="Supprimer" className="text-[var(--texte-faible)] hover:text-[var(--danger-texte)]">
                        <Trash2 className="size-4" />
                      </Bouton>
                    </form>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Carte>
  );
}
