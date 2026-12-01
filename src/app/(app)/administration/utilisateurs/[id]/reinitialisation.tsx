"use client";

import * as React from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Alerte } from "@/components/ui/champ";
import { reinitialiserMotDePasse, type EtatAction } from "../../actions";

/**
 * Reinitialisation du mot de passe. Confirmation explicite avant action :
 * l'operation ferme toutes les sessions du compte concerne.
 */
export function BoutonReinitialisation({ utilisateurId, nom }: { utilisateurId: string; nom: string }) {
  const [confirme, setConfirme] = React.useState(false);
  const [enCours, setEnCours] = React.useState(false);
  const [resultat, setResultat] = React.useState<EtatAction | null>(null);
  const [copie, setCopie] = React.useState(false);

  async function lancer() {
    setEnCours(true);
    const reponse = await reinitialiserMotDePasse(utilisateurId);
    setResultat(reponse);
    setEnCours(false);
    setConfirme(false);
  }

  async function copier(texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      setCopie(false);
    }
  }

  if (resultat?.motDePasseProvisoire) {
    return (
      <Alerte ton="attention" titre="Mot de passe provisoire — affiche une seule fois">
        <p className="mb-2">
          Remettez-le a {nom} en main propre. Les sessions ouvertes ont ete fermees et le mot de
          passe devra etre change a la prochaine connexion.
        </p>
        <div className="flex items-center gap-2">
          <code className="flex-1 rounded-[var(--radius-sm)] bg-[var(--surface)] px-3 py-2 font-mono text-[13px] text-[var(--texte)] select-all">
            {resultat.motDePasseProvisoire}
          </code>
          <Bouton
            type="button"
            variante="secondaire"
            taille="sm"
            onClick={() => copier(resultat.motDePasseProvisoire!)}
          >
            {copie ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copie ? "Copie" : "Copier"}
          </Bouton>
        </div>
      </Alerte>
    );
  }

  if (resultat?.message && !resultat.ok) {
    return <Alerte ton="danger">{resultat.message}</Alerte>;
  }

  if (confirme) {
    return (
      <Alerte ton="attention" titre="Confirmer la reinitialisation">
        <p className="mb-3">
          Un mot de passe provisoire sera genere pour {nom}. Toutes ses sessions ouvertes seront
          immédiatement fermées. L&apos;opération est tracée dans le journal d&apos;audit.
        </p>
        <div className="flex gap-2">
          <Bouton type="button" taille="sm" chargement={enCours} onClick={lancer}>
            Réinitialiser le mot de passe
          </Bouton>
          <Bouton type="button" variante="secondaire" taille="sm" onClick={() => setConfirme(false)}>
            Annuler
          </Bouton>
        </div>
      </Alerte>
    );
  }

  return (
    <Bouton type="button" variante="secondaire" onClick={() => setConfirme(true)}>
      <KeyRound className="size-3.5" aria-hidden />
      Réinitialiser le mot de passe
    </Bouton>
  );
}
