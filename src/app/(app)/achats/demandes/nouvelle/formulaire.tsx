"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { EditeurLignesAchat, type PrestationOption } from "../../editeur-lignes-achat";
import { creerDemande, type EtatAction } from "../../actions";

const ETAT_INITIAL: EtatAction = {};

export function FormulaireDemande({
  fournisseurs,
  projets,
  prestations,
  assujettiTva,
  tauxTvaDefaut,
  prochainNumero,
}: {
  fournisseurs: { id: string; raisonSociale: string }[];
  projets: { id: string; nom: string; code: string }[];
  prestations: PrestationOption[];
  assujettiTva: boolean;
  tauxTvaDefaut: number;
  prochainNumero: string;
}) {
  const [etat, action] = useActionState(creerDemande, ETAT_INITIAL);

  return (
    <form action={action} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire titre="Demande" description={`Le numéro sera attribué à l'enregistrement (prochain : ${prochainNumero}). La demande part en approbation.`}>
            <GrilleChamps>
              <Champ nom="objet" libelle="Objet" requis erreur={etat.erreurs?.objet} pleineLargeur>
                <Saisie required placeholder="Pièces détachées groupe électrogène Richard-Toll" />
              </Champ>
              <Champ nom="fournisseurId" libelle="Fournisseur pressenti" aide="Facultatif à ce stade.">
                <Liste name="fournisseurId" defaultValue="">
                  <option value="">— À déterminer —</option>
                  {fournisseurs.map((f) => (
                    <option key={f.id} value={f.id}>{f.raisonSociale}</option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="projetId" libelle="Projet imputé" aide="Pour affecter le coût à un projet.">
                <Liste name="projetId" defaultValue="">
                  <option value="">— Aucun —</option>
                  {projets.map((p) => (
                    <option key={p.id} value={p.id}>{p.nom} ({p.code})</option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="date" libelle="Date">
                <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
              </Champ>
              <Champ nom="reference" libelle="Référence (devis fournisseur…)">
                <Saisie spellCheck={false} />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Lignes" description={assujettiTva ? "Prix HT du fournisseur." : "Régime CGU : montants HT, sans TVA."}>
            <EditeurLignesAchat prestations={prestations} assujettiTva={assujettiTva} tauxTvaDefaut={tauxTvaDefaut} erreur={etat.erreurs?.lignes} />
          </SectionFormulaire>

          <SectionFormulaire titre="Notes">
            <Champ nom="notes" libelle="Notes internes">
              <Zone rows={2} placeholder="Justification du besoin, urgence…" />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href="/achats/demandes">
            <Bouton variante="secondaire" type="button">Annuler</Bouton>
          </Link>
          <BoutonSoumettre>Soumettre la demande</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
