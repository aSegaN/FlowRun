"use client";

import * as React from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Check } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { TYPES_ABSENCE, LIBELLE_TYPE_ABSENCE } from "@/lib/rh";
import { demanderAbsence, statuerAbsence, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauDemandeAbsence({ collaborateurs }: { collaborateurs: { id: string; nom: string }[] }) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(demanderAbsence, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  if (!ouvert) {
    return <Bouton onClick={() => setOuvert(true)}><Plus className="size-4" aria-hidden />Nouvelle demande</Bouton>;
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte titre="Demande d'absence" action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>} />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="collaborateurId" libelle="Collaborateur" requis erreur={etat.erreurs?.collaborateurId}>
              <Liste name="collaborateurId" required defaultValue="">
                <option value="">— Choisir —</option>
                {collaborateurs.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="type" libelle="Type">
              <Liste name="type" defaultValue="CONGE">
                {TYPES_ABSENCE.map((t) => (<option key={t} value={t}>{LIBELLE_TYPE_ABSENCE[t]}</option>))}
              </Liste>
            </Champ>
            <Champ nom="dateDebut" libelle="Du" requis erreur={etat.erreurs?.dateDebut}>
              <Saisie type="date" required />
            </Champ>
            <Champ nom="dateFin" libelle="Au" requis erreur={etat.erreurs?.dateFin}>
              <Saisie type="date" required />
            </Champ>
            <Champ nom="motif" libelle="Motif" pleineLargeur>
              <Zone rows={2} />
            </Champ>
          </GrilleChamps>
          <p className="text-[12px] text-[var(--texte-faible)]">Le nombre de jours ouvrés est calculé automatiquement (hors week-ends).</p>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Soumettre la demande</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}

export function ActionsAbsence({ id }: { id: string }) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState<string | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);

  async function statuer(cle: string, cible: "APPROUVEE" | "REFUSEE") {
    setEnCours(cle);
    setErreur(null);
    const r = await statuerAbsence(id, cible);
    setEnCours(null);
    if (r?.message && !r.ok) setErreur(r.message);
    else router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {erreur && <span className="text-[12px] text-[var(--danger-texte)]">{erreur}</span>}
      <Bouton taille="sm" chargement={enCours === "a"} onClick={() => statuer("a", "APPROUVEE")}>
        <Check className="size-3.5" aria-hidden />Approuver
      </Bouton>
      <Bouton taille="sm" variante="discret" chargement={enCours === "r"} onClick={() => statuer("r", "REFUSEE")}>
        <X className="size-3.5" aria-hidden />Refuser
      </Bouton>
    </div>
  );
}
