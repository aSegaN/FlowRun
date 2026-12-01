"use client";

import * as React from "react";
import { useActionState } from "react";
import { Champ, Saisie, Zone, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { enregistrerSociete, type EtatAction } from "../actions";

type Societe = {
  raisonSociale: string;
  nomCommercial: string;
  formeJuridique: string | null;
  ninea: string | null;
  rccm: string | null;
  adresse: string | null;
  commune: string | null;
  departement: string | null;
  region: string | null;
  pays: string;
  telephone: string | null;
  email: string | null;
  siteWeb: string | null;
  assujettiTva: boolean;
  tauxTva: number;
  mentionFranchise: string;
  delaiPaiementJours: number;
  conditionsDevis: string | null;
  piedDePage: string | null;
};

const ETAT_INITIAL: EtatAction = {};

export function FormulaireSociete({ societe }: { societe: Societe }) {
  const [etat, action] = useActionState(enregistrerSociete, ETAT_INITIAL);
  const [assujetti, setAssujetti] = React.useState(societe.assujettiTva);

  return (
    <form action={action} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton={etat.ok ? "succes" : "danger"}>{etat.message}</Alerte>}

          <SectionFormulaire
            titre="Identite legale"
            description="Ces mentions figurent obligatoirement sur les devis, factures et courriers."
          >
            <GrilleChamps>
              <Champ nom="raisonSociale" libelle="Denomination legale" requis erreur={etat.erreurs?.raisonSociale}>
                <Saisie defaultValue={societe.raisonSociale} required />
              </Champ>
              <Champ nom="nomCommercial" libelle="Nom commercial" requis erreur={etat.erreurs?.nomCommercial}>
                <Saisie defaultValue={societe.nomCommercial} required />
              </Champ>
              <Champ nom="formeJuridique" libelle="Forme juridique" erreur={etat.erreurs?.formeJuridique}>
                <Saisie defaultValue={societe.formeJuridique ?? ""} placeholder="Entreprise individuelle" />
              </Champ>
              <Champ nom="ninea" libelle="NINEA" erreur={etat.erreurs?.ninea}>
                <Saisie defaultValue={societe.ninea ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="rccm" libelle="RCCM" erreur={etat.erreurs?.rccm}>
                <Saisie defaultValue={societe.rccm ?? ""} spellCheck={false} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Établissement et contacts">
            <GrilleChamps>
              <Champ nom="adresse" libelle="Adresse" erreur={etat.erreurs?.adresse} pleineLargeur>
                <Saisie defaultValue={societe.adresse ?? ""} />
              </Champ>
              <Champ nom="commune" libelle="Commune" erreur={etat.erreurs?.commune}>
                <Saisie defaultValue={societe.commune ?? ""} />
              </Champ>
              <Champ nom="departement" libelle="Departement" erreur={etat.erreurs?.departement}>
                <Saisie defaultValue={societe.departement ?? ""} />
              </Champ>
              <Champ nom="region" libelle="Region" erreur={etat.erreurs?.region}>
                <Saisie defaultValue={societe.region ?? ""} />
              </Champ>
              <Champ nom="pays" libelle="Pays" erreur={etat.erreurs?.pays}>
                <Saisie defaultValue={societe.pays} />
              </Champ>
              <Champ
                nom="telephone"
                libelle="Téléphone commercial"
                aide="Numéro unique porte sur tous les documents."
                erreur={etat.erreurs?.telephone}
              >
                <Saisie defaultValue={societe.telephone ?? ""} inputMode="tel" />
              </Champ>
              <Champ nom="email" libelle="E-mail" erreur={etat.erreurs?.email}>
                <Saisie type="email" defaultValue={societe.email ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="siteWeb" libelle="Site web" erreur={etat.erreurs?.siteWeb}>
                <Saisie defaultValue={societe.siteWeb ?? ""} spellCheck={false} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Regime fiscal"
            description="Un seul reglage bascule tout le système entre franchise (CGU) et regime réel avec TVA."
          >
            <Alerte ton="attention">
              Le regime fiscal conditionne la facturation. Le parametrage par defaut suppose le
              regime CGU, sans TVA. Faites valider le regime applicable par un expert-comptable
              avant d&apos;émettre des factures : au régime réel, la TVA à 18 % et la facturation
              electronique deviennent obligatoires.
            </Alerte>

            <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-[var(--bordure)] p-3 transition-colors hover:bg-[var(--surface-survol)] has-checked:border-[var(--accent)] has-checked:bg-[var(--accent-doux)]">
              <input
                type="checkbox"
                name="assujettiTva"
                defaultChecked={societe.assujettiTva}
                onChange={(e) => setAssujetti(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-[var(--texte)]">
                  La societe est assujettie a la TVA (regime reel)
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-5 text-[var(--texte-doux)]">
                  Decoche : regime CGU, aucune TVA facturee, mention de franchise portee sur les
                  pieces.
                </span>
              </span>
            </label>

            <GrilleChamps>
              <Champ nom="tauxTva" libelle="Taux de TVA (%)" erreur={etat.erreurs?.tauxTva}>
                <Saisie
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  defaultValue={societe.tauxTva}
                  disabled={!assujetti}
                />
              </Champ>
              <Champ
                nom="delaiPaiementJours"
                libelle="Délai de paiement par defaut (jours)"
                erreur={etat.erreurs?.delaiPaiementJours}
              >
                <Saisie type="number" min={0} max={365} defaultValue={societe.delaiPaiementJours} />
              </Champ>
              <Champ
                nom="mentionFranchise"
                libelle="Mention de franchise de TVA"
                aide="Portee sur les factures quand la société n'est pas assujettie."
                erreur={etat.erreurs?.mentionFranchise}
                pleineLargeur
              >
                <Zone defaultValue={societe.mentionFranchise} rows={2} disabled={assujetti} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Mentions sur les documents"
            description="Textes repris automatiquement en bas des devis et des factures."
          >
            <Champ nom="conditionsDevis" libelle="Conditions générales des devis" erreur={etat.erreurs?.conditionsDevis}>
              <Zone
                defaultValue={societe.conditionsDevis ?? ""}
                rows={4}
                placeholder="Validite de l'offre, modalites de règlement, délais d'exécution…"
              />
            </Champ>
            <Champ nom="piedDePage" libelle="Pied de page des documents" erreur={etat.erreurs?.piedDePage}>
              <Zone defaultValue={societe.piedDePage ?? ""} rows={2} />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <BoutonSoumettre>Enregistrer les paramètrès</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
