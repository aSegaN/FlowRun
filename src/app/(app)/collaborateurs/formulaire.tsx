"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import {
  TYPES_CONTRAT, LIBELLE_TYPE_CONTRAT,
  SITUATIONS_FAMILIALES, LIBELLE_SITUATION_FAMILIALE,
} from "@/lib/validation";
import type { EtatAction } from "./actions";

type Collaborateur = {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  utilisateurId: string | null;
  fonction: string | null;
  departement: string | null;
  typeContrat: string;
  dateEntree: Date | null;
  dateSortie: Date | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  salaire: number;
  dateNaissance: Date | null;
  lieuNaissance: string | null;
  nationalite: string | null;
  numeroCni: string | null;
  situationFamiliale: string | null;
  nombreEnfants: number;
  numeroSecuriteSociale: string | null;
  banque: string | null;
  numeroCompte: string | null;
  contactUrgenceNom: string | null;
  contactUrgenceTelephone: string | null;
};

const ETAT_INITIAL: EtatAction = {};

function pourChampDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

export function FormulaireCollaborateur({
  action,
  collaborateur,
  comptes,
  prochainMatricule,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  collaborateur?: Collaborateur;
  comptes: { id: string; nom: string; prenom: string; email: string }[];
  prochainMatricule?: string;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire titre="Identite">
            <GrilleChamps>
              <Champ
                nom="matricule"
                libelle="Matricule"
                aide={collaborateur ? undefined : `Vide = attribution automatique (${prochainMatricule ?? "COL-0001"}).`}
                erreur={etat.erreurs?.matricule}
              >
                <Saisie defaultValue={collaborateur?.matricule ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="typeContrat" libelle="Type de contrat" erreur={etat.erreurs?.typeContrat}>
                <Liste defaultValue={collaborateur?.typeContrat ?? "CDI"}>
                  {TYPES_CONTRAT.map((t) => (
                    <option key={t} value={t}>
                      {LIBELLE_TYPE_CONTRAT[t]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="prenom" libelle="Prenom" requis erreur={etat.erreurs?.prenom}>
                <Saisie defaultValue={collaborateur?.prenom} required />
              </Champ>
              <Champ nom="nom" libelle="Nom" requis erreur={etat.erreurs?.nom}>
                <Saisie defaultValue={collaborateur?.nom} required />
              </Champ>
              <Champ nom="fonction" libelle="Fonction" erreur={etat.erreurs?.fonction}>
                <Saisie defaultValue={collaborateur?.fonction ?? ""} placeholder="Technicien énergie" />
              </Champ>
              <Champ nom="departement" libelle="Departement" erreur={etat.erreurs?.departement}>
                <Saisie defaultValue={collaborateur?.departement ?? ""} placeholder="Opérations" />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Coordonnees"
            description="Chaque employé doit être joignable : e-mail, téléphone et adresse sont obligatoires."
          >
            <GrilleChamps>
              <Champ nom="telephone" libelle="Téléphone" requis erreur={etat.erreurs?.telephone}>
                <Saisie defaultValue={collaborateur?.telephone ?? ""} required inputMode="tel" placeholder="77 123 45 67" />
              </Champ>
              <Champ nom="email" libelle="E-mail" requis erreur={etat.erreurs?.email}>
                <Saisie type="email" defaultValue={collaborateur?.email ?? ""} required spellCheck={false} />
              </Champ>
              <Champ nom="adresse" libelle="Adresse" requis erreur={etat.erreurs?.adresse} pleineLargeur>
                <Saisie defaultValue={collaborateur?.adresse ?? ""} required placeholder="Quartier, ville" />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Contrat et rémunération"
            description="Le salaire mensuel brut est exprime en francs CFA, conformement a l'usage au Senegal."
          >
            <GrilleChamps>
              <Champ nom="dateEntree" libelle="Date d'entrée" erreur={etat.erreurs?.dateEntree}>
                <Saisie type="date" defaultValue={pourChampDate(collaborateur?.dateEntree)} />
              </Champ>
              <Champ
                nom="dateSortie"
                libelle="Date de sortie"
                aide="A renseigner uniquement au depart."
                erreur={etat.erreurs?.dateSortie}
              >
                <Saisie type="date" defaultValue={pourChampDate(collaborateur?.dateSortie)} />
              </Champ>
              <Champ nom="salaire" libelle="Salaire mensuel brut (F CFA)" erreur={etat.erreurs?.salaire}>
                <Saisie
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={collaborateur?.salaire ?? 0}
                  inputMode="numeric"
                />
              </Champ>
              <Champ
                nom="utilisateurId"
                libelle="Compte FlowRun rattache"
                aide="Permet de relier les saisies de l'application a ce collaborateur."
                erreur={etat.erreurs?.utilisateurId}
              >
                <Liste defaultValue={collaborateur?.utilisateurId ?? ""}>
                  <option value="">— Aucun —</option>
                  {comptes.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.prenom} {u.nom} ({u.email})
                    </option>
                  ))}
                </Liste>
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Dossier administratif"
            description="État civil, situation familiale et pièces du dossier de l'employé."
          >
            <GrilleChamps>
              <Champ nom="dateNaissance" libelle="Date de naissance" erreur={etat.erreurs?.dateNaissance}>
                <Saisie type="date" defaultValue={pourChampDate(collaborateur?.dateNaissance)} />
              </Champ>
              <Champ nom="lieuNaissance" libelle="Lieu de naissance" erreur={etat.erreurs?.lieuNaissance}>
                <Saisie defaultValue={collaborateur?.lieuNaissance ?? ""} placeholder="Dakar" />
              </Champ>
              <Champ nom="nationalite" libelle="Nationalite" erreur={etat.erreurs?.nationalite}>
                <Saisie defaultValue={collaborateur?.nationalite ?? "Senegalaise"} placeholder="Senegalaise" />
              </Champ>
              <Champ
                nom="numeroCni"
                libelle="N° pièce d'identite (CNI)"
                erreur={etat.erreurs?.numeroCni}
              >
                <Saisie defaultValue={collaborateur?.numeroCni ?? ""} spellCheck={false} placeholder="1 234 1999 00123" />
              </Champ>
              <Champ nom="situationFamiliale" libelle="Situation familiale" erreur={etat.erreurs?.situationFamiliale}>
                <Liste defaultValue={collaborateur?.situationFamiliale ?? ""}>
                  <option value="">— Non precise —</option>
                  {SITUATIONS_FAMILIALES.map((s) => (
                    <option key={s} value={s}>
                      {LIBELLE_SITUATION_FAMILIALE[s]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="nombreEnfants" libelle="Nombre d'enfants" erreur={etat.erreurs?.nombreEnfants}>
                <Saisie type="number" min={0} step={1} defaultValue={collaborateur?.nombreEnfants ?? 0} inputMode="numeric" />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Social, paie et urgence"
            description="Informations confidentielles : sécurité sociale, versement du salaire et personne a prevenir."
          >
            <GrilleChamps>
              <Champ
                nom="numeroSecuriteSociale"
                libelle="N° sécurité sociale (IPRES / CSS)"
                erreur={etat.erreurs?.numeroSecuriteSociale}
              >
                <Saisie defaultValue={collaborateur?.numeroSecuriteSociale ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="banque" libelle="Banque" erreur={etat.erreurs?.banque}>
                <Saisie defaultValue={collaborateur?.banque ?? ""} placeholder="CBAO, Ecobank…" />
              </Champ>
              <Champ
                nom="numeroCompte"
                libelle="N° de compte / RIB"
                aide="Pour le versement du salaire."
                erreur={etat.erreurs?.numeroCompte}
              >
                <Saisie defaultValue={collaborateur?.numeroCompte ?? ""} spellCheck={false} />
              </Champ>
              <Champ nom="contactUrgenceNom" libelle="Personne a prevenir" erreur={etat.erreurs?.contactUrgenceNom}>
                <Saisie defaultValue={collaborateur?.contactUrgenceNom ?? ""} placeholder="Nom et lien" />
              </Champ>
              <Champ
                nom="contactUrgenceTelephone"
                libelle="Téléphone d'urgence"
                erreur={etat.erreurs?.contactUrgenceTelephone}
              >
                <Saisie defaultValue={collaborateur?.contactUrgenceTelephone ?? ""} inputMode="tel" placeholder="77 123 45 67" />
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
            {collaborateur ? "Enregistrer les modifications" : "Créer le collaborateur"}
          </BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
