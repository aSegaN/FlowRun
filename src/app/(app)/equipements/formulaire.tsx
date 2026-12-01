"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import {
  CATEGORIES_EQUIPEMENT, LIBELLE_CATEGORIE_EQUIPEMENT,
  ETATS_EQUIPEMENT, LIBELLE_ETAT_EQUIPEMENT,
} from "@/lib/validation";
import type { EtatAction } from "./actions";

type Equipement = {
  id: string;
  code: string;
  libelle: string;
  categorie: string;
  marque: string | null;
  modele: string | null;
  numeroSerie: string | null;
  immatriculation: string | null;
  dateAcquisition: Date | null;
  valeurAcquisition: number | null;
  etat: string;
  siteId: string | null;
  prochaineMaintenance: Date | null;
  notes: string | null;
};

const ETAT_INITIAL: EtatAction = {};

function pourChampDate(d: Date | null | undefined): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

export function FormulaireEquipement({
  action,
  equipement,
  sites,
  prochainCode,
  retourHref,
  autoriserMaintenanceManuelle = false,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  equipement?: Equipement;
  sites: { id: string; nom: string; code: string }[];
  prochainCode?: string;
  retourHref: string;
  /** Le statut « En maintenance » se gère normalement par la fiche de
   *  maintenance ; seul un profil habilité (admin) peut le forcer ici. */
  autoriserMaintenanceManuelle?: boolean;
}) {
  const etatsProposes = ETATS_EQUIPEMENT.filter(
    (e) => e !== "MAINTENANCE" || autoriserMaintenanceManuelle || equipement?.etat === "MAINTENANCE",
  );
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);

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
                aide={equipement ? undefined : `Vide = attribution automatique (${prochainCode ?? "EQP-0001"}).`}
                erreur={etat.erreurs?.code}
              >
                <Saisie defaultValue={equipement?.code ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="categorie" libelle="Catégorie" erreur={etat.erreurs?.categorie}>
                <Liste defaultValue={equipement?.categorie ?? "AUTRE"}>
                  {CATEGORIES_EQUIPEMENT.map((c) => (
                    <option key={c} value={c}>
                      {LIBELLE_CATEGORIE_EQUIPEMENT[c]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="libelle" libelle="Designation" requis erreur={etat.erreurs?.libelle} pleineLargeur>
                <Saisie defaultValue={equipement?.libelle} required placeholder="Groupe électrogène 60 kVA" />
              </Champ>
              <Champ nom="marque" libelle="Marque" erreur={etat.erreurs?.marque}>
                <Saisie defaultValue={equipement?.marque ?? ""} />
              </Champ>
              <Champ nom="modele" libelle="Modèle" erreur={etat.erreurs?.modele}>
                <Saisie defaultValue={equipement?.modele ?? ""} />
              </Champ>
              <Champ nom="numeroSerie" libelle="Numéro de serie" erreur={etat.erreurs?.numeroSerie}>
                <Saisie defaultValue={equipement?.numeroSerie ?? ""} spellCheck={false} />
              </Champ>
              <Champ
                nom="immatriculation"
                libelle="Immatriculation"
                aide="Pour les véhicules."
                erreur={etat.erreurs?.immatriculation}
              >
                <Saisie defaultValue={equipement?.immatriculation ?? ""} spellCheck={false} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Affectation et état">
            <GrilleChamps>
              <Champ
                nom="etat"
                libelle="État"
                aide="La mise en/hors maintenance passe par la fiche de maintenance de l'équipement."
                erreur={etat.erreurs?.etat}
              >
                <Liste defaultValue={equipement?.etat ?? "DISPONIBLE"}>
                  {etatsProposes.map((e) => (
                    <option key={e} value={e}>
                      {LIBELLE_ETAT_EQUIPEMENT[e]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ
                nom="siteId"
                libelle="Site d'affectation"
                aide="Obligatoire si l'état est « Affecte »."
                erreur={etat.erreurs?.siteId}
              >
                <Liste defaultValue={equipement?.siteId ?? ""}>
                  <option value="">— Aucun —</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nom} ({s.code})
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ
                nom="prochaineMaintenance"
                libelle="Prochaine maintenance"
                aide="Une échéance sous 30 jours remonte sur le tableau de bord."
                erreur={etat.erreurs?.prochaineMaintenance}
              >
                <Saisie type="date" defaultValue={pourChampDate(equipement?.prochaineMaintenance)} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Acquisition">
            <GrilleChamps>
              <Champ nom="dateAcquisition" libelle="Date d'acquisition" erreur={etat.erreurs?.dateAcquisition}>
                <Saisie type="date" defaultValue={pourChampDate(equipement?.dateAcquisition)} />
              </Champ>
              <Champ
                nom="valeurAcquisition"
                libelle="Valeur d'acquisition (F CFA)"
                erreur={etat.erreurs?.valeurAcquisition}
              >
                <Saisie
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={equipement?.valeurAcquisition ?? ""}
                  inputMode="numeric"
                />
              </Champ>
              <Champ nom="notes" libelle="Notes" erreur={etat.erreurs?.notes} pleineLargeur>
                <Zone defaultValue={equipement?.notes ?? ""} rows={3} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>
            {equipement ? "Enregistrer les modifications" : "Créer l'équipement"}
          </BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
