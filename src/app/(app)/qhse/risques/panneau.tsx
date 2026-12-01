"use client";

import * as React from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import {
  CATEGORIES_RISQUE, LIBELLE_CATEGORIE_RISQUE, STATUTS_RISQUE, LIBELLE_STATUT_RISQUE,
  criticite, niveauCriticite, LIBELLE_NIVEAU_CRITICITE,
} from "@/lib/qhse";
import { creerRisque, changerStatutRisque, type EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function PanneauRisque({ sites, projets }: { sites: { id: string; nom: string }[]; projets: { id: string; nom: string }[] }) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerRisque, ETAT_INITIAL);
  const [prob, setProb] = React.useState(2);
  const [grav, setGrav] = React.useState(2);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  const crit = criticite(prob, grav);
  const niveau = niveauCriticite(crit);

  if (!ouvert) {
    return <Bouton onClick={() => setOuvert(true)}><Plus className="size-4" aria-hidden />Nouveau risque</Bouton>;
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte titre="Nouveau risque" action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>} />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-4">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
          <GrilleChamps>
            <Champ nom="libelle" libelle="Risque" requis erreur={etat.erreurs?.libelle} pleineLargeur>
              <Saisie required placeholder="Chute de hauteur lors des travaux sur pylône" />
            </Champ>
            <Champ nom="categorie" libelle="Catégorie">
              <Liste name="categorie" defaultValue="SECURITE">
                {CATEGORIES_RISQUE.map((c) => (<option key={c} value={c}>{LIBELLE_CATEGORIE_RISQUE[c]}</option>))}
              </Liste>
            </Champ>
            <Champ nom="probabilite" libelle="Probabilité (1-5)">
              <Liste name="probabilite" value={String(prob)} onChange={(e) => setProb(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => (<option key={n} value={n}>{n}</option>))}
              </Liste>
            </Champ>
            <Champ nom="gravite" libelle="Gravité (1-5)">
              <Liste name="gravite" value={String(grav)} onChange={(e) => setGrav(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => (<option key={n} value={n}>{n}</option>))}
              </Liste>
            </Champ>
            <Champ nom="siteId" libelle="Site">
              <Liste name="siteId" defaultValue="">
                <option value="">— Général —</option>
                {sites.map((s) => (<option key={s.id} value={s.id}>{s.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="projetId" libelle="Projet">
              <Liste name="projetId" defaultValue="">
                <option value="">— Général —</option>
                {projets.map((p) => (<option key={p.id} value={p.id}>{p.nom}</option>))}
              </Liste>
            </Champ>
            <Champ nom="mesures" libelle="Mesures de maîtrise" pleineLargeur>
              <Zone rows={2} placeholder="EPI, consignation, formation, procédure…" />
            </Champ>
          </GrilleChamps>
          <div className="rounded-[var(--radius-md)] bg-[var(--surface-douce)] px-4 py-3 text-[13px]">
            Criticité : <span className="font-semibold text-[var(--texte)]">{crit}</span> / 25 — niveau{" "}
            <span className={niveau === "MAJEUR" || niveau === "ELEVE" ? "font-semibold text-[var(--danger-texte)]" : "font-semibold text-[var(--texte)]"}>
              {LIBELLE_NIVEAU_CRITICITE[niveau]}
            </span>
          </div>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Enregistrer le risque</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}

export function StatutRisque({ id, statut }: { id: string; statut: string }) {
  const router = useRouter();
  return (
    <form action={async (fd) => { await changerStatutRisque(id, String(fd.get("statut") ?? "")); router.refresh(); }}>
      <Liste name="statut" defaultValue={statut} aria-label="Statut du risque" onChange={(e) => e.currentTarget.form?.requestSubmit()} className="h-8 text-[12.5px]">
        {STATUTS_RISQUE.map((s) => (<option key={s} value={s}>{LIBELLE_STATUT_RISQUE[s]}</option>))}
      </Liste>
    </form>
  );
}
