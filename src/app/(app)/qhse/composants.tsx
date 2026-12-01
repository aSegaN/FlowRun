"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { STATUTS_INCIDENT, LIBELLE_STATUT_INCIDENT, STATUTS_ACTION, LIBELLE_STATUT_ACTION } from "@/lib/qhse";
import { changerStatutIncident, changerStatutAction, creerActionCorrective, type EtatAction } from "./actions";

/** Changement de statut d'un incident. */
export function StatutIncident({ id, statut }: { id: string; statut: string }) {
  const router = useRouter();
  const [erreur, setErreur] = React.useState<string | null>(null);
  return (
    <div className="space-y-2">
      {erreur && <Alerte ton="danger">{erreur}</Alerte>}
      <form
        action={async (fd) => {
          const r = await changerStatutIncident(id, String(fd.get("statut") ?? ""));
          if (r?.message && !r.ok) setErreur(r.message);
          else router.refresh();
        }}
      >
        <Liste name="statut" defaultValue={statut} aria-label="Statut de l'incident" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
          {STATUTS_INCIDENT.map((s) => (<option key={s} value={s}>{LIBELLE_STATUT_INCIDENT[s]}</option>))}
        </Liste>
      </form>
    </div>
  );
}

/** Statut d'une action corrective (liste déroulante inline). */
export function StatutAction({ id, statut }: { id: string; statut: string }) {
  const router = useRouter();
  return (
    <form action={async (fd) => { await changerStatutAction(id, String(fd.get("statut") ?? "")); router.refresh(); }}>
      <Liste name="statut" defaultValue={statut} aria-label="Statut de l'action" onChange={(e) => e.currentTarget.form?.requestSubmit()} className="h-8 text-[12.5px]">
        {STATUTS_ACTION.map((s) => (<option key={s} value={s}>{LIBELLE_STATUT_ACTION[s]}</option>))}
      </Liste>
    </form>
  );
}

const ETAT_INITIAL: EtatAction = {};

/** Ajout d'une action corrective rattachée à un incident ou un risque. */
export function PanneauAction({
  incidentId,
  risqueId,
  collaborateurs,
}: {
  incidentId?: string;
  risqueId?: string;
  collaborateurs: { id: string; nom: string }[];
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerActionCorrective, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  if (!ouvert) {
    return <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert(true)}><Plus className="size-3.5" aria-hidden />Ajouter une action</Bouton>;
  }

  return (
    <form ref={formulaire} action={action} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-3">
      {incidentId && <input type="hidden" name="incidentId" value={incidentId} />}
      {risqueId && <input type="hidden" name="risqueId" value={risqueId} />}
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
      <Champ nom="libelle" libelle="Action à mener" requis erreur={etat.erreurs?.libelle}>
        <Saisie required placeholder="Installer un garde-corps sur la plateforme" />
      </Champ>
      <GrilleChamps>
        <Champ nom="responsableId" libelle="Responsable">
          <Liste name="responsableId" defaultValue="">
            <option value="">— Non assigné —</option>
            {collaborateurs.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
          </Liste>
        </Champ>
        <Champ nom="dateEcheance" libelle="Échéance">
          <Saisie type="date" />
        </Champ>
      </GrilleChamps>
      <Champ nom="description" libelle="Précisions">
        <Zone rows={2} />
      </Champ>
      <div className="flex gap-2">
        <BoutonSoumettre taille="sm">Créer l'action</BoutonSoumettre>
        <Bouton type="button" variante="secondaire" taille="sm" onClick={() => setOuvert(false)}>Annuler</Bouton>
      </div>
    </form>
  );
}
