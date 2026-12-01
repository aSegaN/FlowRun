"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { NATURES_INCIDENT, LIBELLE_NATURE_INCIDENT, GRAVITES_INCIDENT, LIBELLE_GRAVITE_INCIDENT } from "@/lib/qhse";
import { creerIncident, type EtatAction } from "../../actions";

const ETAT_INITIAL: EtatAction = {};

export function FormulaireIncident({
  sites,
  projets,
  collaborateurs,
  prochainNumero,
}: {
  sites: { id: string; nom: string }[];
  projets: { id: string; nom: string }[];
  collaborateurs: { id: string; nom: string }[];
  prochainNumero: string;
}) {
  const [etat, action] = useActionState(creerIncident, ETAT_INITIAL);

  return (
    <form action={action} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}
          <SectionFormulaire titre="Déclaration" description={`Numéro attribué à l'enregistrement (prochain : ${prochainNumero}).`}>
            <GrilleChamps>
              <Champ nom="nature" libelle="Nature" erreur={etat.erreurs?.nature}>
                <Liste name="nature" defaultValue="PRESQU_ACCIDENT">
                  {NATURES_INCIDENT.map((n) => (<option key={n} value={n}>{LIBELLE_NATURE_INCIDENT[n]}</option>))}
                </Liste>
              </Champ>
              <Champ nom="gravite" libelle="Gravité">
                <Liste name="gravite" defaultValue="MINEURE">
                  {GRAVITES_INCIDENT.map((g) => (<option key={g} value={g}>{LIBELLE_GRAVITE_INCIDENT[g]}</option>))}
                </Liste>
              </Champ>
              <Champ nom="titre" libelle="Titre" requis erreur={etat.erreurs?.titre} pleineLargeur>
                <Saisie required placeholder="Chute d'un outil depuis l'échafaudage" />
              </Champ>
              <Champ nom="date" libelle="Date">
                <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
              </Champ>
              <label className="mt-6 flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--texte)]">
                <input type="checkbox" name="avecArret" className="size-4 accent-[var(--accent)]" />
                Accident avec arrêt de travail
              </label>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Contexte">
            <GrilleChamps>
              <Champ nom="siteId" libelle="Site">
                <Liste name="siteId" defaultValue="">
                  <option value="">— Non précisé —</option>
                  {sites.map((s) => (<option key={s.id} value={s.id}>{s.nom}</option>))}
                </Liste>
              </Champ>
              <Champ nom="projetId" libelle="Projet">
                <Liste name="projetId" defaultValue="">
                  <option value="">— Non précisé —</option>
                  {projets.map((p) => (<option key={p.id} value={p.id}>{p.nom}</option>))}
                </Liste>
              </Champ>
              <Champ nom="collaborateurId" libelle="Personne impliquée / déclarant">
                <Liste name="collaborateurId" defaultValue="">
                  <option value="">— Non précisé —</option>
                  {collaborateurs.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
                </Liste>
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Détail">
            <Champ nom="description" libelle="Description des faits" requis erreur={etat.erreurs?.description}>
              <Zone required rows={4} placeholder="Circonstances, conséquences, personnes présentes…" />
            </Champ>
            <Champ nom="mesuresImmediates" libelle="Mesures immédiates prises">
              <Zone rows={2} placeholder="Sécurisation de la zone, premiers secours…" />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>
        <PiedCarte>
          <Link href="/qhse/incidents"><Bouton variante="secondaire" type="button">Annuler</Bouton></Link>
          <BoutonSoumettre>Déclarer l'incident</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
