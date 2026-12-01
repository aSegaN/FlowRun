"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X, Flag, Trash2 } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/divers";
import { formatDate, cn } from "@/lib/utils";
import {
  TYPES_ACTIVITE, LIBELLE_TYPE_ACTIVITE, STATUTS_ACTIVITE, LIBELLE_STATUT_ACTIVITE,
} from "@/lib/operations";
import { creerActivite, changerStatutActivite, supprimerActivite, type EtatAction } from "../../operations-actions";

const ETAT_INITIAL: EtatAction = {};

type Activite = {
  id: string;
  libelle: string;
  description: string | null;
  type: string;
  statut: string;
  avancement: number;
  siteNom: string | null;
  responsableNom: string | null;
  dateFinPrevue: Date | null;
};

const TON_STATUT: Record<string, "neutre" | "info" | "succes" | "danger"> = {
  A_FAIRE: "neutre", EN_COURS: "info", FAIT: "succes", BLOQUE: "danger",
};

export function PanneauActivites({
  projetId,
  activites,
  sites,
  collaborateurs,
  peutCreer,
  peutModifier,
  peutSupprimer,
}: {
  projetId: string;
  activites: Activite[];
  sites: { id: string; nom: string }[];
  collaborateurs: { id: string; nom: string }[];
  peutCreer: boolean;
  peutModifier: boolean;
  peutSupprimer: boolean;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerActivite.bind(null, projetId), ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  return (
    <div className="space-y-4">
      {peutCreer && !ouvert && (
        <Bouton onClick={() => setOuvert(true)}>
          <Plus className="size-4" aria-hidden />
          Ajouter une activité
        </Bouton>
      )}

      {ouvert && (
        <Carte>
          <EnTeteCarte
            titre="Nouvelle activité"
            action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>}
          />
          <form ref={formulaire} action={action}>
            <CorpsCarte className="space-y-4">
              {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}
              <GrilleChamps>
                <Champ nom="libelle" libelle="Libellé" requis erreur={etat.erreurs?.libelle} pleineLargeur>
                  <Saisie required placeholder="Études et dimensionnement" />
                </Champ>
                <Champ nom="type" libelle="Type">
                  <Liste name="type" defaultValue="TACHE">
                    {TYPES_ACTIVITE.map((t) => (<option key={t} value={t}>{LIBELLE_TYPE_ACTIVITE[t]}</option>))}
                  </Liste>
                </Champ>
                <Champ nom="statut" libelle="Statut">
                  <Liste name="statut" defaultValue="A_FAIRE">
                    {STATUTS_ACTIVITE.map((s) => (<option key={s} value={s}>{LIBELLE_STATUT_ACTIVITE[s]}</option>))}
                  </Liste>
                </Champ>
                <Champ nom="siteId" libelle="Site concerné">
                  <Liste name="siteId" defaultValue="">
                    <option value="">— Tout le projet —</option>
                    {sites.map((s) => (<option key={s.id} value={s.id}>{s.nom}</option>))}
                  </Liste>
                </Champ>
                <Champ nom="responsableId" libelle="Responsable">
                  <Liste name="responsableId" defaultValue="">
                    <option value="">— Non assigné —</option>
                    {collaborateurs.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
                  </Liste>
                </Champ>
                <Champ nom="dateDebutPrevue" libelle="Début prévu">
                  <Saisie type="date" />
                </Champ>
                <Champ nom="dateFinPrevue" libelle="Fin prévue">
                  <Saisie type="date" />
                </Champ>
                <Champ nom="description" libelle="Description" pleineLargeur>
                  <Zone rows={2} />
                </Champ>
              </GrilleChamps>
            </CorpsCarte>
            <PiedCarte>
              <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
              <BoutonSoumettre>Ajouter</BoutonSoumettre>
            </PiedCarte>
          </form>
        </Carte>
      )}

      <Carte>
        <EnTeteCarte titre={`Activités et jalons (${activites.length})`} description="L'avancement du projet est la moyenne de ses activités." />
        {activites.length === 0 ? (
          <CorpsCarte>
            <EtatVide titre="Aucune activité" description="Décomposez le projet en tâches et jalons pour suivre son avancement." />
          </CorpsCarte>
        ) : (
          <ul className="divide-y divide-[var(--bordure)]">
            {activites.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 shrink-0">
                  {a.type === "JALON" ? (
                    <Flag className="size-4 text-[var(--accent)]" aria-hidden />
                  ) : (
                    <span className={cn("block size-2.5 rounded-full", a.statut === "FAIT" ? "bg-[var(--succes-texte)]" : a.statut === "EN_COURS" ? "bg-[var(--info-texte)]" : a.statut === "BLOQUE" ? "bg-[var(--danger-texte)]" : "bg-[var(--texte-faible)]")} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--texte)]">
                    {a.libelle}
                    {a.type === "JALON" && <Badge ton="marque">Jalon</Badge>}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--texte-faible)]">
                    {[a.siteNom, a.responsableNom, a.dateFinPrevue ? `échéance ${formatDate(a.dateFinPrevue)}` : null].filter(Boolean).join(" · ") || "—"}
                  </p>
                  {a.statut === "EN_COURS" && (
                    <div className="mt-1.5 h-1.5 w-40 overflow-hidden rounded-full bg-[var(--surface-douce)]">
                      <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.max(a.avancement, 2)}%` }} />
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {peutModifier ? (
                    <form action={changerStatutActivite.bind(null, a.id, projetId)}>
                      <Liste name="statut" defaultValue={a.statut} aria-label="Statut" onChange={(e) => e.currentTarget.form?.requestSubmit()} className="h-8 text-[12px]">
                        {STATUTS_ACTIVITE.map((s) => (<option key={s} value={s}>{LIBELLE_STATUT_ACTIVITE[s]}</option>))}
                      </Liste>
                    </form>
                  ) : (
                    <Badge ton={TON_STATUT[a.statut] ?? "neutre"}>{LIBELLE_STATUT_ACTIVITE[a.statut]}</Badge>
                  )}
                  {peutSupprimer && (
                    <form action={supprimerActivite.bind(null, a.id, projetId)}>
                      <Bouton type="submit" variante="fantome" taille="icone" aria-label="Supprimer" className="text-[var(--texte-faible)] hover:text-[var(--danger-texte)]">
                        <Trash2 className="size-4" />
                      </Bouton>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Carte>
    </div>
  );
}
