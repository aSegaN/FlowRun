"use client";

import * as React from "react";
import { useActionState } from "react";
import { DatabaseBackup, RotateCcw } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Alerte } from "@/components/ui/champ";
import { lancerSauvegarde, lancerRestauration, type EtatSauvegarde } from "./actions";

const ETAT_INITIAL: EtatSauvegarde = {};

export function PanneauSauvegarde() {
  const [etat, action] = useActionState(lancerSauvegarde, ETAT_INITIAL);

  return (
    <Carte>
      <EnTeteCarte
        titre="Créer une sauvegarde"
        description="Copie coherente de la base, ecrite dans le dossier de sauvegarde sur Google Drive."
      />
      <CorpsCarte>
        {etat.message && (
          <Alerte ton={etat.ok ? "succes" : "danger"} className="mb-4">
            {etat.message}
          </Alerte>
        )}
        <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Champ
              nom="etiquette"
              libelle="Etiquette (facultatif)"
              aide="Ajoutee au nom du fichier, pour retrouver une sauvegarde de référence."
            >
              <Saisie placeholder="avant-clôture-2026" spellCheck={false} />
            </Champ>
          </div>
          <BoutonSoumettre libelleEnCours="Sauvegarde…" className="sm:mb-[1.4rem]">
            <DatabaseBackup className="size-4" aria-hidden />
            Sauvegarder maintenant
          </BoutonSoumettre>
        </form>
      </CorpsCarte>
    </Carte>
  );
}

export function PanneauRestauration({
  sauvegardes,
}: {
  sauvegardes: { nom: string; libelle: string }[];
}) {
  const [etat, action] = useActionState(lancerRestauration, ETAT_INITIAL);
  const [ouvert, setOuvert] = React.useState(false);

  return (
    <Carte>
      <EnTeteCarte
        titre="Restaurer une sauvegarde"
        description="Remplace la base courante. L'état actuel est d'abord copie, l'opération reste donc reversible."
        action={
          !ouvert && sauvegardes.length > 0 ? (
            <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert(true)}>
              <RotateCcw className="size-3.5" aria-hidden />
              Restaurer
            </Bouton>
          ) : undefined
        }
      />
      <CorpsCarte>
        {etat.message && (
          <Alerte ton={etat.ok ? "succes" : "danger"} className="mb-4">
            {etat.message}
          </Alerte>
        )}

        {sauvegardes.length === 0 ? (
          <p className="text-[13px] text-[var(--texte-doux)]">
            Aucune sauvegarde disponible. Créez-en une avant de pouvoir restaurer.
          </p>
        ) : !ouvert ? (
          <p className="text-[13px] leading-6 text-[var(--texte-doux)]">
            La restauration ecrase toutes les donnees saisies depuis la sauvegarde choisie. Elle
            demande une confirmation explicite et un redemarrage de l&apos;application.
          </p>
        ) : (
          <form action={action} className="space-y-4">
            <Alerte ton="danger" titre="Opération destructive">
              Toutes les données saisies depuis la sauvegarde choisie seront perdues. Un fichier
              « avant-restauration » sera créé pour permettre de revenir en arriere.
            </Alerte>

            <Champ nom="fichier" libelle="Sauvegarde a restaurer" requis>
              <Liste required defaultValue="">
                <option value="" disabled>
                  — Choisir —
                </option>
                {sauvegardes.map((s) => (
                  <option key={s.nom} value={s.nom}>
                    {s.libelle}
                  </option>
                ))}
              </Liste>
            </Champ>

            <Champ
              nom="confirmation"
              libelle="Saisissez RESTAURER pour confirmer"
              requis
              aide="La confirmation litterale evite tout declenchement accidentel."
            >
              <Saisie required autoComplete="off" spellCheck={false} placeholder="RESTAURER" />
            </Champ>

            <div className="flex gap-2">
              <BoutonSoumettre variante="danger" libelleEnCours="Restauration…">
                Restaurer la base
              </BoutonSoumettre>
              <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>
                Annuler
              </Bouton>
            </div>
          </form>
        )}
      </CorpsCarte>
    </Carte>
  );
}
