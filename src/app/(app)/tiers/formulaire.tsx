"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte, Etiquette } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import {
  NATURES_TIERS, LIBELLE_NATURE_TIERS,
  FORMES_JURIDIQUES, LIBELLE_FORME_JURIDIQUE, exigenceIdentifiants,
} from "@/lib/validation";
import { cn, listeDepuisTexte } from "@/lib/utils";
import type { EtatAction } from "./actions";

export type ContactPrincipal = {
  nom: string;
  prenom: string | null;
  fonction: string | null;
  telephone: string | null;
  email: string | null;
};

type Tiers = {
  id: string;
  code: string;
  natures: string;
  raisonSociale: string;
  sigle: string | null;
  formeJuridique: string;
  ninea: string | null;
  rccm: string | null;
  secteur: string | null;
  adresse: string | null;
  ville: string | null;
  region: string | null;
  pays: string;
  telephone: string | null;
  email: string | null;
  siteWeb: string | null;
  delaiPaiementJours: number | null;
  plafondCredit: number | null;
  assujettiTva: boolean;
  notes: string | null;
};

const ETAT_INITIAL: EtatAction = {};

export function FormulaireTiers({
  action,
  tiers,
  contactPrincipal,
  delaiParDefaut,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  tiers?: Tiers;
  contactPrincipal?: ContactPrincipal | null;
  delaiParDefaut: number;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const naturesInitiales = tiers ? listeDepuisTexte(tiers.natures) : ["CLIENT"];
  const [natures, setNatures] = React.useState<string[]>(naturesInitiales);
  const [forme, setForme] = React.useState(tiers?.formeJuridique ?? "SARL");
  const exigence = exigenceIdentifiants(forme);
  // Garde la valeur héritée (PERSONNE_MORALE…) visible si le tiers en porte une.
  const formeHeritee = tiers && !FORMES_JURIDIQUES.includes(tiers.formeJuridique as never)
    ? tiers.formeJuridique
    : null;

  function basculer(nature: string) {
    setNatures((actuelles) =>
      actuelles.includes(nature) ? actuelles.filter((n) => n !== nature) : [...actuelles, nature],
    );
  }

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire
            titre="Nature de la relation"
            description="Un même tiers peut être a la fois client et fournisseur. Le code attribue suit la nature dominante."
          >
            <div className="flex flex-wrap gap-2">
              {NATURES_TIERS.map((nature) => {
                const actif = natures.includes(nature);
                return (
                  <label
                    key={nature}
                    className={cn(
                      "cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                      actif
                        ? "border-[var(--accent)] bg-[var(--accent-doux)] text-[var(--accent-contraste)]"
                        : "border-[var(--bordure-forte)] text-[var(--texte-doux)] hover:bg-[var(--surface-survol)]",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="natures"
                      value={nature}
                      checked={actif}
                      onChange={() => basculer(nature)}
                      className="sr-only"
                    />
                    {LIBELLE_NATURE_TIERS[nature]}
                  </label>
                );
              })}
            </div>
            {etat.erreurs?.natures && (
              <p role="alert" className="text-[12px] font-medium text-[var(--danger-texte)]">
                {etat.erreurs.natures}
              </p>
            )}
          </SectionFormulaire>

          <SectionFormulaire titre="Identification">
            <GrilleChamps>
              <Champ
                nom="raisonSociale"
                libelle="Raison sociale"
                requis
                erreur={etat.erreurs?.raisonSociale}
                pleineLargeur
              >
                <Saisie defaultValue={tiers?.raisonSociale} required maxLength={200} />
              </Champ>

              <Champ nom="sigle" libelle="Sigle" erreur={etat.erreurs?.sigle}>
                <Saisie defaultValue={tiers?.sigle ?? ""} maxLength={40} placeholder="SDE, SENELEC…" />
              </Champ>

              <Champ nom="formeJuridique" libelle="Forme juridique" erreur={etat.erreurs?.formeJuridique}>
                <Liste name="formeJuridique" value={forme} onChange={(e) => setForme(e.target.value)}>
                  {FORMES_JURIDIQUES.map((f) => (
                    <option key={f} value={f}>{LIBELLE_FORME_JURIDIQUE[f]}</option>
                  ))}
                  {formeHeritee && (
                    <option value={formeHeritee}>{LIBELLE_FORME_JURIDIQUE[formeHeritee] ?? formeHeritee}</option>
                  )}
                </Liste>
              </Champ>

              <Champ
                nom="ninea"
                libelle="NINEA"
                requis={exigence.ninea}
                aide={exigence.ninea ? "Obligatoire pour cette forme. 9 chiffres, suffixe facultatif." : "9 chiffres, suffixe etablissement facultatif."}
                erreur={etat.erreurs?.ninea}
              >
                <Saisie defaultValue={tiers?.ninea ?? ""} placeholder="013563590" inputMode="numeric" />
              </Champ>

              <Champ
                nom="rccm"
                libelle="RCCM"
                requis={exigence.rccm}
                aide={exigence.rccm ? "Obligatoire pour cette forme. Format SN.DKR.2026.A.46350." : "Format SN.DKR.2026.A.46350."}
                erreur={etat.erreurs?.rccm}
              >
                <Saisie defaultValue={tiers?.rccm ?? ""} placeholder="SN.DKR.2026.A.46350" />
              </Champ>

              <Champ nom="secteur" libelle="Secteur d'activité" erreur={etat.erreurs?.secteur}>
                <Saisie defaultValue={tiers?.secteur ?? ""} placeholder="Operateur télécom, BTP…" />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Coordonnees">
            <GrilleChamps>
              <Champ nom="adresse" libelle="Adresse" erreur={etat.erreurs?.adresse} pleineLargeur>
                <Saisie defaultValue={tiers?.adresse ?? ""} />
              </Champ>
              <Champ nom="ville" libelle="Ville" erreur={etat.erreurs?.ville}>
                <Saisie defaultValue={tiers?.ville ?? ""} placeholder="Dakar" />
              </Champ>
              <Champ nom="region" libelle="Region" erreur={etat.erreurs?.region}>
                <Saisie defaultValue={tiers?.region ?? ""} placeholder="Dakar" />
              </Champ>
              <Champ nom="pays" libelle="Pays" erreur={etat.erreurs?.pays}>
                <Saisie defaultValue={tiers?.pays ?? "Senegal"} />
              </Champ>
              <Champ nom="telephone" libelle="Téléphone" erreur={etat.erreurs?.telephone}>
                <Saisie defaultValue={tiers?.telephone ?? ""} placeholder="77 615 34 24" inputMode="tel" />
              </Champ>
              <Champ nom="email" libelle="E-mail" requis erreur={etat.erreurs?.email}>
                <Saisie type="email" required defaultValue={tiers?.email ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="siteWeb" libelle="Site web" erreur={etat.erreurs?.siteWeb}>
                <Saisie defaultValue={tiers?.siteWeb ?? ""} spellCheck={false} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Personne à contacter"
            description="Interlocuteur principal du tiers. Au moins une personne à contacter est requise."
          >
            <GrilleChamps>
              <Champ nom="contactNom" libelle="Nom" requis erreur={etat.erreurs?.contactNom}>
                <Saisie required defaultValue={contactPrincipal?.nom ?? ""} maxLength={100} placeholder="Diop" />
              </Champ>
              <Champ nom="contactPrenom" libelle="Prénom" erreur={etat.erreurs?.contactPrenom}>
                <Saisie defaultValue={contactPrincipal?.prenom ?? ""} maxLength={100} placeholder="Awa" />
              </Champ>
              <Champ nom="contactFonction" libelle="Fonction" erreur={etat.erreurs?.contactFonction}>
                <Saisie defaultValue={contactPrincipal?.fonction ?? ""} placeholder="Responsable achats" />
              </Champ>
              <Champ nom="contactTelephone" libelle="Téléphone" erreur={etat.erreurs?.contactTelephone}>
                <Saisie defaultValue={contactPrincipal?.telephone ?? ""} placeholder="77 123 45 67" inputMode="tel" />
              </Champ>
              <Champ nom="contactEmail" libelle="E-mail du contact" erreur={etat.erreurs?.contactEmail}>
                <Saisie type="email" defaultValue={contactPrincipal?.email ?? ""} spellCheck={false} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Conditions commerciales"
            description="Laissez vide pour appliquer les conditions par defaut de la société."
          >
            <GrilleChamps>
              <Champ
                nom="delaiPaiementJours"
                libelle="Délai de paiement (jours)"
                aide={`Defaut societe : ${delaiParDefaut} jours.`}
                erreur={etat.erreurs?.delaiPaiementJours}
              >
                <Saisie
                  type="number"
                  min={0}
                  max={365}
                  defaultValue={tiers?.delaiPaiementJours ?? ""}
                  placeholder={String(delaiParDefaut)}
                />
              </Champ>

              <Champ
                nom="plafondCredit"
                libelle="Plafond de credit (F CFA)"
                aide="Encours maximum tolere avant blocage commercial."
                erreur={etat.erreurs?.plafondCredit}
              >
                <Saisie type="number" min={0} step={1} defaultValue={tiers?.plafondCredit ?? ""} />
              </Champ>

              <div className="space-y-1.5">
                <Etiquette htmlFor="assujettiTva">Fiscalite</Etiquette>
                <label className="flex h-9.5 cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--bordure-forte)] px-3">
                  <input
                    id="assujettiTva"
                    type="checkbox"
                    name="assujettiTva"
                    defaultChecked={tiers?.assujettiTva ?? true}
                    className="size-4 accent-[var(--accent)]"
                  />
                  <span className="text-[13px] text-[var(--texte)]">Tiers assujetti a la TVA</span>
                </label>
              </div>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Notes internes">
            <Champ nom="notes" libelle="Notes" erreur={etat.erreurs?.notes}>
              <Zone
                defaultValue={tiers?.notes ?? ""}
                rows={4}
                placeholder="Interlocuteurs, historique, points de vigilance…"
              />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>{tiers ? "Enregistrer les modifications" : "Créer le tiers"}</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
