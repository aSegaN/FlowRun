"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { EditeurLignes, type PrestationOption, type LigneEtat } from "./editeur-lignes";
import type { EtatAction } from "./actions";

const ETAT_INITIAL: EtatAction = {};

function pourChampDate(d: Date | null | undefined): string {
  return d ? new Date(d).toISOString().slice(0, 10) : "";
}

export function FormulaireDevis({
  action,
  piece,
  clients,
  projets,
  prestations,
  assujettiTva,
  tauxTvaDefaut,
  dureeValiditeDefaut,
  retourHref,
  prochainNumero,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  piece?: {
    type: string;
    clientId: string;
    projetId: string | null;
    contactNom: string | null;
    date: Date;
    dateValidite: Date | null;
    objet: string | null;
    conditions: string | null;
    notes: string | null;
    lignes: LigneEtat[];
  };
  clients: { id: string; raisonSociale: string; code: string }[];
  projets: { id: string; nom: string; code: string; clientId: string | null }[];
  prestations: PrestationOption[];
  assujettiTva: boolean;
  tauxTvaDefaut: number;
  dureeValiditeDefaut: number;
  retourHref: string;
  prochainNumero?: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const validiteDefaut = new Date(Date.now() + dureeValiditeDefaut * 86400000);

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire
            titre="En-tete"
            description={
              piece
                ? undefined
                : `Le numero sera attribue a l'enregistrement${prochainNumero ? ` (prochain : ${prochainNumero})` : ""}.`
            }
          >
            <GrilleChamps>
              <Champ nom="type" libelle="Type de pièce" erreur={etat.erreurs?.type}>
                <Liste defaultValue={piece?.type ?? "DEVIS"} disabled={Boolean(piece)}>
                  <option value="DEVIS">Devis</option>
                  <option value="PROFORMA">Facture proforma</option>
                </Liste>
              </Champ>
              <Champ nom="clientId" libelle="Client" requis erreur={etat.erreurs?.clientId}>
                <Liste defaultValue={piece?.clientId ?? ""} required>
                  <option value="">— Choisir un client —</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.raisonSociale} ({c.code})
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="projetId" libelle="Projet rattache" erreur={etat.erreurs?.projetId}>
                <Liste defaultValue={piece?.projetId ?? ""}>
                  <option value="">— Aucun —</option>
                  {projets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom} ({p.code})
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="contactNom" libelle="Contact (interlocuteur)" erreur={etat.erreurs?.contactNom}>
                <Saisie defaultValue={piece?.contactNom ?? ""} placeholder="M. Diagne, Directeur des opérations" />
              </Champ>
              <Champ nom="date" libelle="Date" erreur={etat.erreurs?.date}>
                <Saisie type="date" defaultValue={pourChampDate(piece?.date ?? new Date())} />
              </Champ>
              <Champ
                nom="dateValidite"
                libelle="Validite de l'offre"
                aide={`Par defaut ${dureeValiditeDefaut} jours.`}
                erreur={etat.erreurs?.dateValidite}
              >
                <Saisie type="date" defaultValue={pourChampDate(piece?.dateValidite ?? validiteDefaut)} />
              </Champ>
              <Champ nom="objet" libelle="Objet" erreur={etat.erreurs?.objet} pleineLargeur>
                <Saisie defaultValue={piece?.objet ?? ""} placeholder="Maintenance preventive parc énergie 2026" />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Lignes"
            description={
              assujettiTva
                ? "Prix HT ; la TVA s'applique selon le taux de chaque ligne."
                : "Regime CGU : montants HT, sans TVA."
            }
          >
            <EditeurLignes
              prestations={prestations}
              assujettiTva={assujettiTva}
              tauxTvaDefaut={tauxTvaDefaut}
              lignesInitiales={piece?.lignes}
              erreur={etat.erreurs?.lignes}
            />
          </SectionFormulaire>

          <SectionFormulaire titre="Conditions et notes">
            <Champ nom="conditions" libelle="Conditions" erreur={etat.erreurs?.conditions}>
              <Zone
                defaultValue={piece?.conditions ?? ""}
                rows={3}
                placeholder="Validite, modalites de règlement, délais d'exécution…"
              />
            </Champ>
            <Champ nom="notes" libelle="Notes internes" aide="Non imprimees sur le document." erreur={etat.erreurs?.notes}>
              <Zone defaultValue={piece?.notes ?? ""} rows={2} />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>{piece ? "Enregistrer" : "Créer le devis"}</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
