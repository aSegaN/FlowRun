"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { FAMILLES, LIBELLE_FAMILLE, NATURES_PRESTATION, LIBELLE_NATURE_PRESTATION } from "@/lib/validation";
import { formatMontant } from "@/lib/utils";
import type { EtatAction } from "./actions";

type Prestation = {
  id: string;
  code: string;
  libelle: string;
  description: string | null;
  famille: string;
  nature: string;
  unite: string;
  prixUnitaire: number;
  coutStandard: number;
  tauxTva: number | null;
};

const UNITES = ["U", "ml", "m2", "m3", "kg", "jour", "h", "mois", "forfait", "km", "lot"];
const ETAT_INITIAL: EtatAction = {};

export function FormulairePrestation({
  action,
  prestation,
  prochainCode,
  tauxTvaSociete,
  assujettiTva,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  prestation?: Prestation;
  prochainCode?: string;
  tauxTvaSociete: number;
  assujettiTva: boolean;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const [prix, setPrix] = React.useState(prestation?.prixUnitaire ?? 0);
  const [cout, setCout] = React.useState(prestation?.coutStandard ?? 0);

  const marge = prix - cout;
  const tauxMarge = prix > 0 ? Math.round((marge / prix) * 100) : 0;

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire titre="Identification">
            <GrilleChamps>
              <Champ
                nom="code"
                libelle="Code"
                aide={prestation ? undefined : `Vide = attribution automatique (${prochainCode ?? "PRS-0001"}).`}
                erreur={etat.erreurs?.code}
              >
                <Saisie defaultValue={prestation?.code ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="unite" libelle="Unité" requis erreur={etat.erreurs?.unite}>
                <Liste defaultValue={prestation?.unite ?? "U"}>
                  {UNITES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="libelle" libelle="Libelle" requis erreur={etat.erreurs?.libelle} pleineLargeur>
                <Saisie
                  defaultValue={prestation?.libelle}
                  required
                  placeholder="Installation et mise en service d'un groupe électrogène"
                />
              </Champ>
              <Champ nom="famille" libelle="Famille metier" erreur={etat.erreurs?.famille}>
                <Liste defaultValue={prestation?.famille ?? "AUTRE"}>
                  {FAMILLES.map((f) => (
                    <option key={f} value={f}>
                      {LIBELLE_FAMILLE[f]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="nature" libelle="Nature" erreur={etat.erreurs?.nature}>
                <Liste defaultValue={prestation?.nature ?? "SERVICE"}>
                  {NATURES_PRESTATION.map((n) => (
                    <option key={n} value={n}>
                      {LIBELLE_NATURE_PRESTATION[n]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="description" libelle="Description" erreur={etat.erreurs?.description} pleineLargeur>
                <Zone
                  defaultValue={prestation?.description ?? ""}
                  rows={3}
                  placeholder="Contenu de la prestation, livrables, exclusions…"
                />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Tarification"
            description="Le prix alimente les devis, le coût standard sert au calcul de marge prévisionnelle."
          >
            <GrilleChamps>
              <Champ nom="prixUnitaire" libelle="Prix de vente unitaire HT (F CFA)" erreur={etat.erreurs?.prixUnitaire}>
                <Saisie
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={prestation?.prixUnitaire ?? 0}
                  onChange={(e) => setPrix(Number(e.target.value) || 0)}
                  inputMode="numeric"
                />
              </Champ>
              <Champ nom="coutStandard" libelle="Coût standard (F CFA)" erreur={etat.erreurs?.coutStandard}>
                <Saisie
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={prestation?.coutStandard ?? 0}
                  onChange={(e) => setCout(Number(e.target.value) || 0)}
                  inputMode="numeric"
                />
              </Champ>
              <Champ
                nom="tauxTva"
                libelle="Taux de TVA specifique (%)"
                aide={
                  assujettiTva
                    ? `Vide = taux societe (${tauxTvaSociete} %).`
                    : "La societe est en regime CGU : la TVA ne s'applique pas."
                }
                erreur={etat.erreurs?.tauxTva}
              >
                <Saisie
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  defaultValue={prestation?.tauxTva ?? ""}
                  placeholder={assujettiTva ? String(tauxTvaSociete) : "—"}
                  disabled={!assujettiTva}
                />
              </Champ>
            </GrilleChamps>

            <div className="rounded-[var(--radius-md)] bg-[var(--surface-douce)] px-4 py-3">
              <p className="text-[12.5px] text-[var(--texte-doux)]">
                Marge unitaire previsionnelle :{" "}
                <span
                  className={
                    marge >= 0
                      ? "font-semibold text-[var(--succes-texte)]"
                      : "font-semibold text-[var(--danger-texte)]"
                  }
                >
                  {formatMontant(marge)}
                </span>
                {prix > 0 && <span className="text-[var(--texte-faible)]"> · {tauxMarge} % du prix de vente</span>}
              </p>
            </div>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>
            {prestation ? "Enregistrer les modifications" : "Créer la prestation"}
          </BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
