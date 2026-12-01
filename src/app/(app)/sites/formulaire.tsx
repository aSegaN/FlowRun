"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { TYPES_SITE, LIBELLE_TYPE_SITE, APPARTENANCES_SITE, LIBELLE_APPARTENANCE_SITE } from "@/lib/validation";
import type { EtatAction } from "./actions";

type Site = {
  id: string;
  code: string;
  nom: string;
  type: string;
  appartenance: string;
  clientId: string | null;
  adresse: string | null;
  ville: string | null;
  region: string | null;
  latitude: number | null;
  longitude: number | null;
  acces: string | null;
  notes: string | null;
};

const ETAT_INITIAL: EtatAction = {};

export function FormulaireSite({
  action,
  site,
  clients,
  prochainCode,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  site?: Site;
  clients: { id: string; raisonSociale: string; code: string }[];
  prochainCode?: string;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const [appartenance, setAppartenance] = React.useState(site?.appartenance ?? "CLIENT");

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire titre="Identification du site">
            <GrilleChamps>
              <Champ
                nom="code"
                libelle="Code du site"
                aide={
                  site
                    ? "Modifier le code casse les references externes : a eviter une fois le site en exploitation."
                    : `Laissez vide pour une attribution automatique (${prochainCode ?? "SIT-0001"}). Saisissez le code de l'operateur s'il existe.`
                }
                erreur={etat.erreurs?.code}
              >
                <Saisie defaultValue={site?.code ?? ""} placeholder="DKR-0142" spellCheck={false} />
              </Champ>

              <Champ nom="type" libelle="Type de site" erreur={etat.erreurs?.type}>
                <Liste defaultValue={site?.type ?? "AUTRE"}>
                  {TYPES_SITE.map((t) => (
                    <option key={t} value={t}>
                      {LIBELLE_TYPE_SITE[t]}
                    </option>
                  ))}
                </Liste>
              </Champ>

              <Champ nom="nom" libelle="Nom du site" requis erreur={etat.erreurs?.nom} pleineLargeur>
                <Saisie defaultValue={site?.nom} required placeholder="Pylone Malika Sam 1" />
              </Champ>

              <Champ
                nom="appartenance"
                libelle="Appartenance"
                aide="Un site qui ne vous appartient pas doit être rattache a un client."
              >
                <Liste
                  name="appartenance"
                  value={appartenance}
                  onChange={(e) => setAppartenance(e.target.value)}
                >
                  {APPARTENANCES_SITE.map((a) => (
                    <option key={a} value={a}>
                      {LIBELLE_APPARTENANCE_SITE[a]}
                    </option>
                  ))}
                </Liste>
              </Champ>

              {appartenance === "CLIENT" ? (
                <Champ
                  nom="clientId"
                  libelle="Client / gestionnaire"
                  requis
                  aide="Le tiers pour le compte duquel le site est exploite."
                  erreur={etat.erreurs?.clientId}
                >
                  <Liste defaultValue={site?.clientId ?? ""}>
                    <option value="">— Choisir le client —</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.raisonSociale} ({c.code})
                      </option>
                    ))}
                  </Liste>
                </Champ>
              ) : (
                <Champ nom="clientProprietaire" libelle="Propriétaire">
                  <p className="flex h-9.5 items-center text-[13px] text-[var(--texte-doux)]">
                    Site propre FLOW NRG — aucun client rattaché.
                  </p>
                </Champ>
              )}
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Localisation">
            <GrilleChamps>
              <Champ nom="adresse" libelle="Adresse" erreur={etat.erreurs?.adresse} pleineLargeur>
                <Saisie defaultValue={site?.adresse ?? ""} />
              </Champ>
              <Champ nom="ville" libelle="Ville" erreur={etat.erreurs?.ville}>
                <Saisie defaultValue={site?.ville ?? ""} placeholder="Pikine" />
              </Champ>
              <Champ nom="region" libelle="Region" erreur={etat.erreurs?.region}>
                <Saisie defaultValue={site?.region ?? ""} placeholder="Dakar" />
              </Champ>
              <Champ
                nom="latitude"
                libelle="Latitude"
                aide="Degres decimaux, ex. 14.7892."
                erreur={etat.erreurs?.latitude}
              >
                <Saisie type="number" step="any" defaultValue={site?.latitude ?? ""} inputMode="decimal" />
              </Champ>
              <Champ
                nom="longitude"
                libelle="Longitude"
                aide="Degres decimaux, ex. -17.3214."
                erreur={etat.erreurs?.longitude}
              >
                <Saisie type="number" step="any" defaultValue={site?.longitude ?? ""} inputMode="decimal" />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Accès et consignes"
            description="Informations utiles aux équipes qui interviennent sur place."
          >
            <Champ nom="acces" libelle="Conditions d'accès" erreur={etat.erreurs?.acces}>
              <Zone
                defaultValue={site?.acces ?? ""}
                rows={3}
                placeholder="Gardien sur place, clés au bureau, autorisation prealable 48 h…"
              />
            </Champ>
            <Champ nom="notes" libelle="Notes" erreur={etat.erreurs?.notes}>
              <Zone defaultValue={site?.notes ?? ""} rows={3} />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>{site ? "Enregistrer les modifications" : "Créer le site"}</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
