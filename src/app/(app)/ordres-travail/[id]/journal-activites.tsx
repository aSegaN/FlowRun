"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/divers";
import { formatDate, formatNombre } from "@/lib/utils";
import { TYPES_ACTIVITE_INTERVENTION, LIBELLE_TYPE_ACTIVITE_INTERVENTION } from "@/lib/operations";
import {
  ajouterActiviteIntervention,
  supprimerActiviteIntervention,
  type EtatAction,
} from "@/app/(app)/projets/operations-actions";

const ETAT_INITIAL: EtatAction = {};

type Activite = {
  id: string;
  date: Date;
  type: string;
  libelle: string;
  description: string | null;
  intervenant: string | null;
  duree: number | null;
};

export function JournalActivitesOT({
  otId,
  activites,
  intervenants,
  peutModifier,
  verrouille,
}: {
  otId: string;
  activites: Activite[];
  intervenants: { id: string; nom: string }[];
  peutModifier: boolean;
  verrouille: boolean;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(ajouterActiviteIntervention.bind(null, otId), ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  const totalHeures = activites.reduce((s, a) => s + (a.duree ?? 0), 0);
  const peutAjouter = peutModifier && !verrouille;

  return (
    <Carte>
      <EnTeteCarte
        titre="Journal des activités"
        description="Toutes les activités réalisées par les équipes sur cet ordre de travail, quel qu'en soit le type."
        action={peutAjouter ? (
          <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert((o) => !o)}>
            {ouvert ? <X className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
            {ouvert ? "Fermer" : "Consigner une activité"}
          </Bouton>
        ) : undefined}
      />

      {ouvert && peutAjouter && (
        <form ref={formulaire} action={action} className="border-b border-[var(--bordure)] bg-[var(--surface-douce)] px-5 py-4">
          {etat.message && !etat.ok && <Alerte ton="danger" className="mb-3">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="libelle" libelle="Activité réalisée" requis erreur={etat.erreurs?.libelle} pleineLargeur>
              <Saisie required placeholder="Pose du mât et fixation des panneaux" />
            </Champ>
            <Champ nom="type" libelle="Type d'activité">
              <Liste name="type" defaultValue="INSTALLATION">
                {TYPES_ACTIVITE_INTERVENTION.map((t) => (
                  <option key={t} value={t}>{LIBELLE_TYPE_ACTIVITE_INTERVENTION[t]}</option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="intervenantId" libelle="Intervenant">
              <Liste name="intervenantId" defaultValue="">
                <option value="">— Non précisé —</option>
                {intervenants.map((i) => (
                  <option key={i.id} value={i.id}>{i.nom}</option>
                ))}
              </Liste>
            </Champ>
            <Champ nom="date" libelle="Date">
              <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </Champ>
            <Champ nom="duree" libelle="Durée (heures)" erreur={etat.erreurs?.duree}>
              <Saisie type="number" min={0} step="any" placeholder="2" inputMode="decimal" />
            </Champ>
            <Champ nom="description" libelle="Détails" pleineLargeur>
              <Zone rows={2} placeholder="Constats, matériel utilisé, points de vigilance…" />
            </Champ>
          </GrilleChamps>
          <div className="mt-4 flex justify-end">
            <BoutonSoumettre taille="sm" libelleEnCours="Enregistrement…">Ajouter au journal</BoutonSoumettre>
          </div>
        </form>
      )}

      {activites.length === 0 ? (
        <CorpsCarte>
          <EtatVide
            titre="Aucune activité consignée"
            description={
              peutAjouter
                ? "Consignez chaque activité réalisée sur le terrain pour tracer l'intervention."
                : "Aucune activité n'a été consignée sur cet ordre de travail."
            }
          />
        </CorpsCarte>
      ) : (
        <>
          <ul className="divide-y divide-[var(--bordure)]">
            {activites.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge ton="neutre">{LIBELLE_TYPE_ACTIVITE_INTERVENTION[a.type] ?? a.type}</Badge>
                    <span className="text-[13.5px] font-medium text-[var(--texte)]">{a.libelle}</span>
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[var(--texte-faible)]">
                    {[
                      formatDate(a.date),
                      a.intervenant,
                      a.duree !== null ? `${formatNombre(a.duree)} h` : null,
                    ].filter(Boolean).join(" · ")}
                  </span>
                  {a.description && (
                    <span className="mt-1 block text-[12.5px] leading-5 whitespace-pre-line text-[var(--texte-doux)]">
                      {a.description}
                    </span>
                  )}
                </span>
                {peutAjouter && (
                  <form action={supprimerActiviteIntervention.bind(null, a.id, otId)}>
                    <Bouton
                      type="submit"
                      variante="fantome"
                      taille="icone"
                      aria-label="Supprimer"
                      className="text-[var(--texte-faible)] hover:text-[var(--danger-texte)]"
                    >
                      <Trash2 className="size-4" />
                    </Bouton>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {totalHeures > 0 && (
            <div className="border-t border-[var(--bordure)] px-5 py-3 text-right text-[12.5px] text-[var(--texte-doux)]">
              Total consigné : <span className="font-semibold text-[var(--texte)]">{formatNombre(totalHeures)} h</span>
              {" "}sur {activites.length} activité{activites.length > 1 ? "s" : ""}
            </div>
          )}
        </>
      )}
    </Carte>
  );
}
