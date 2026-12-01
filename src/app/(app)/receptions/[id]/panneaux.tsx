"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { Plus, PenLine, CheckCircle2 } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Alerte } from "@/components/ui/champ";
import { GRAVITES_RESERVE, LIBELLE_GRAVITE } from "@/lib/operations";
import { ajouterReserve, leverReserve, signerPv, type EtatAction } from "@/app/(app)/projets/operations-actions";

/** Ajouter une réserve au PV. */
export function PanneauReserve({ pvId, sites }: { pvId: string; sites: { id: string; nom: string }[] }) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(ajouterReserve.bind(null, pvId), {} as EtatAction);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  if (!ouvert) {
    return (
      <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert(true)}>
        <Plus className="size-3.5" aria-hidden />
        Ajouter une réserve
      </Bouton>
    );
  }

  return (
    <form ref={formulaire} action={action} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-3">
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
      <Champ nom="libelle" libelle="Réserve constatée" requis erreur={etat.erreurs?.libelle}>
        <Saisie required placeholder="Reprise de l'étanchéité du local technique" />
      </Champ>
      <div className="grid gap-3 sm:grid-cols-2">
        <Champ nom="gravite" libelle="Gravité">
          <Liste name="gravite" defaultValue="MINEURE">
            {GRAVITES_RESERVE.map((g) => (<option key={g} value={g}>{LIBELLE_GRAVITE[g]}</option>))}
          </Liste>
        </Champ>
        {sites.length > 0 && (
          <Champ nom="siteId" libelle="Site concerné">
            <Liste name="siteId" defaultValue="">
              <option value="">— Général —</option>
              {sites.map((s) => (<option key={s.id} value={s.id}>{s.nom}</option>))}
            </Liste>
          </Champ>
        )}
      </div>
      <div className="flex gap-2">
        <BoutonSoumettre taille="sm">Ajouter</BoutonSoumettre>
        <Bouton type="button" variante="secondaire" taille="sm" onClick={() => setOuvert(false)}>Annuler</Bouton>
      </div>
    </form>
  );
}

export function BoutonLeverReserve({ id, pvId }: { id: string; pvId: string }) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState(false);
  return (
    <Bouton
      type="button"
      variante="fantome"
      taille="sm"
      chargement={enCours}
      onClick={async () => {
        setEnCours(true);
        await leverReserve(id, pvId);
        setEnCours(false);
        router.refresh();
      }}
    >
      <CheckCircle2 className="size-3.5" aria-hidden />
      Lever
    </Bouton>
  );
}

export function BoutonSignerPv({ id, reservesOuvertes }: { id: string; reservesOuvertes: number }) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState(false);
  const [confirme, setConfirme] = React.useState(false);
  const [erreur, setErreur] = React.useState<string | null>(null);

  async function signer() {
    setEnCours(true);
    setErreur(null);
    const r = await signerPv(id);
    setEnCours(false);
    setConfirme(false);
    if (r?.message && !r.ok) setErreur(r.message);
    else router.refresh();
  }

  if (erreur) return <Alerte ton="danger">{erreur}</Alerte>;

  if (confirme) {
    return (
      <Alerte ton={reservesOuvertes > 0 ? "attention" : "info"} titre="Confirmer la signature">
        <p className="mb-3">
          La signature fige le PV et met à jour le statut de réception de chaque site du projet
          {reservesOuvertes > 0 ? ` (le PV sera marqué « avec réserves », ${reservesOuvertes} réserve(s) ouverte(s)).` : " (réception sans réserve)."}
        </p>
        <div className="flex gap-2">
          <Bouton type="button" taille="sm" chargement={enCours} onClick={signer}>Signer le PV</Bouton>
          <Bouton type="button" variante="secondaire" taille="sm" onClick={() => setConfirme(false)}>Annuler</Bouton>
        </div>
      </Alerte>
    );
  }

  return (
    <Bouton onClick={() => setConfirme(true)}>
      <PenLine className="size-3.5" aria-hidden />
      Signer le PV
    </Bouton>
  );
}
