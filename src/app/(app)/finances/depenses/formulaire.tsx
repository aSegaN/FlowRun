"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Champ, Saisie, Liste, GrilleChamps, SectionFormulaire, Alerte } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { CATEGORIES_DEPENSE, LIBELLE_CATEGORIE_DEPENSE } from "@/lib/validation-ventes";
import { formatMontant } from "@/lib/utils";
import { calculerLigne } from "@/lib/ventes";
import type { EtatAction } from "../actions";

const ETAT_INITIAL: EtatAction = {};

export function FormulaireDepense({
  action,
  fournisseurs,
  projets,
  collaborateurs,
  assujettiTva,
  tauxTvaDefaut,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  fournisseurs: { id: string; raisonSociale: string }[];
  projets: { id: string; nom: string }[];
  collaborateurs: { id: string; nom: string }[];
  assujettiTva: boolean;
  tauxTvaDefaut: number;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const [type, setType] = React.useState("DEPENSE");
  const [montantHT, setMontantHT] = React.useState(0);
  const [avecTva, setAvecTva] = React.useState(false);
  const [taux, setTaux] = React.useState(tauxTvaDefaut);

  const t = calculerLigne({ quantite: 1, prixUnitaire: montantHT, remisePct: 0, tauxTva: taux }, assujettiTva && avecTva);

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire titre="Nature de la dépense">
            <GrilleChamps>
              <Champ nom="type" libelle="Type" erreur={etat.erreurs?.type}>
                <Liste name="type" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="DEPENSE">Dépense (fournisseur)</option>
                  <option value="NOTE_FRAIS">Note de frais (collaborateur)</option>
                </Liste>
              </Champ>
              <Champ nom="categorie" libelle="Catégorie" erreur={etat.erreurs?.categorie}>
                <Liste name="categorie" defaultValue="AUTRE">
                  {CATEGORIES_DEPENSE.map((c) => (
                    <option key={c} value={c}>
                      {LIBELLE_CATEGORIE_DEPENSE[c]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="objet" libelle="Objet" requis erreur={etat.erreurs?.objet} pleineLargeur>
                <Saisie required placeholder="Carburant intervention Richard-Toll" />
              </Champ>
              <Champ nom="date" libelle="Date">
                <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
              </Champ>

              {type === "DEPENSE" ? (
                <Champ nom="tiersId" libelle="Fournisseur">
                  <Liste name="tiersId" defaultValue="">
                    <option value="">— Aucun —</option>
                    {fournisseurs.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.raisonSociale}
                      </option>
                    ))}
                  </Liste>
                </Champ>
              ) : (
                <Champ nom="collaborateurId" libelle="Collaborateur">
                  <Liste name="collaborateurId" defaultValue="">
                    <option value="">— Aucun —</option>
                    {collaborateurs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </Liste>
                </Champ>
              )}

              <Champ nom="projetId" libelle="Projet imputé" aide="Pour affecter la dépense au coût d'un projet." pleineLargeur>
                <Liste name="projetId" defaultValue="">
                  <option value="">— Aucun —</option>
                  {projets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))}
                </Liste>
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire titre="Montant">
            <GrilleChamps>
              <Champ nom="montantHT" libelle="Montant HT (F CFA)" requis erreur={etat.erreurs?.montantHT}>
                <Saisie
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={montantHT || ""}
                  onChange={(e) => setMontantHT(Number(e.target.value) || 0)}
                />
              </Champ>
              {assujettiTva && (
                <>
                  <div className="space-y-1.5">
                    <span className="block text-[13px] font-medium text-[var(--texte)]">TVA récupérable</span>
                    <label className="flex h-9.5 cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--bordure-forte)] px-3">
                      <input
                        type="checkbox"
                        name="assujettiTva"
                        checked={avecTva}
                        onChange={(e) => setAvecTva(e.target.checked)}
                        className="size-4 accent-[var(--accent)]"
                      />
                      <span className="text-[13px] text-[var(--texte)]">Dépense soumise à TVA</span>
                    </label>
                  </div>
                  <Champ nom="tauxTva" libelle="Taux (%)">
                    <Saisie
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={taux}
                      onChange={(e) => setTaux(Number(e.target.value) || 0)}
                      disabled={!avecTva}
                    />
                  </Champ>
                </>
              )}
            </GrilleChamps>

            <div className="rounded-[var(--radius-md)] bg-[var(--surface-douce)] px-4 py-3 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[var(--texte-doux)]">Montant TTC</span>
                <span className="tabulaire font-semibold text-[var(--texte)]">{formatMontant(t.totalTTC)}</span>
              </div>
            </div>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>Enregistrer la dépense</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
