"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Alerte } from "@/components/ui/champ";
import { supprimerRole, type EtatAction } from "../../actions";

/**
 * Suppression d'un role personnalise. Confirmation explicite, et message
 * d'erreur affiche sur place quand l'action est refusee (role systeme, role
 * encore attribue a des comptes).
 */
export function BoutonSuppressionRole({ roleId, libelle }: { roleId: string; libelle: string }) {
  const [confirme, setConfirme] = React.useState(false);
  const [enCours, setEnCours] = React.useState(false);
  const [erreur, setErreur] = React.useState<string | null>(null);

  async function lancer() {
    setEnCours(true);
    setErreur(null);
    // En cas de succes l'action redirige ; on ne revient ici qu'en cas d'echec.
    const reponse: EtatAction = await supprimerRole(roleId);
    setEnCours(false);
    setConfirme(false);
    if (reponse?.message) setErreur(reponse.message);
  }

  if (erreur) {
    return (
      <div className="w-full max-w-md">
        <Alerte ton="danger">{erreur}</Alerte>
      </div>
    );
  }

  if (confirme) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[13px] text-[var(--texte-doux)]">Supprimer « {libelle} » ?</span>
        <Bouton type="button" variante="danger" taille="sm" chargement={enCours} onClick={lancer}>
          Confirmer
        </Bouton>
        <Bouton type="button" variante="secondaire" taille="sm" onClick={() => setConfirme(false)}>
          Annuler
        </Bouton>
      </div>
    );
  }

  return (
    <Bouton type="button" variante="danger" onClick={() => setConfirme(true)}>
      <Trash2 className="size-3.5" aria-hidden />
      Supprimer
    </Bouton>
  );
}
