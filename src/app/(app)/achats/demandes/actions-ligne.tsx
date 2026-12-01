"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Alerte } from "@/components/ui/champ";
import { changerStatutDemande, type EtatAction } from "../actions";

/** Approuver / refuser une demande d'achat depuis la liste ou le détail. */
export function ActionsDemande({ id, statut, peutValider }: { id: string; statut: string; peutValider: boolean }) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState<string | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);

  async function lancer(cle: string, cible: string) {
    setEnCours(cle);
    setErreur(null);
    const r: EtatAction = await changerStatutDemande(id, cible);
    setEnCours(null);
    if (r?.message && !r.ok) setErreur(r.message);
    else router.refresh();
  }

  if (statut !== "SOUMISE" || !peutValider) return null;

  return (
    <div className="space-y-2">
      {erreur && <Alerte ton="danger">{erreur}</Alerte>}
      <div className="flex gap-2">
        <Bouton taille="sm" chargement={enCours === "app"} onClick={() => lancer("app", "APPROUVEE")}>
          <Check className="size-3.5" aria-hidden />
          Approuver
        </Bouton>
        <Bouton taille="sm" variante="discret" chargement={enCours === "ref"} onClick={() => lancer("ref", "REFUSEE")}>
          <X className="size-3.5" aria-hidden />
          Refuser
        </Bouton>
      </div>
    </div>
  );
}
