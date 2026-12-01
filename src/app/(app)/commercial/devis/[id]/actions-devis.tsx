"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Send, Check, X, ArrowRightLeft, Receipt } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Alerte } from "@/components/ui/champ";
import {
  changerStatutDevis, transformerEnCommande, facturerDevisDirect, type EtatAction,
} from "../../actions";

/** Boutons d'action du cycle de vie d'un devis, selon son statut. */
export function ActionsDevis({
  id,
  statut,
  peutValider,
  peutCommander,
  peutFacturer,
}: {
  id: string;
  statut: string;
  peutValider: boolean;
  peutCommander: boolean;
  peutFacturer: boolean;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState<string | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);

  async function lancer(cle: string, fn: () => Promise<EtatAction>) {
    setEnCours(cle);
    setErreur(null);
    const r = await fn();
    setEnCours(null);
    if (r?.message && !r.ok) setErreur(r.message);
    else router.refresh();
  }

  return (
    <div className="space-y-3">
      {erreur && <Alerte ton="danger">{erreur}</Alerte>}
      <div className="flex flex-wrap gap-2">
        {statut === "BROUILLON" && (
          <Bouton chargement={enCours === "env"} onClick={() => lancer("env", () => changerStatutDevis(id, "ENVOYE"))}>
            <Send className="size-3.5" aria-hidden />
            Marquer comme envoyé
          </Bouton>
        )}

        {["ENVOYE", "BROUILLON"].includes(statut) && peutValider && (
          <Bouton
            variante="secondaire"
            chargement={enCours === "acc"}
            onClick={() => lancer("acc", () => changerStatutDevis(id, "ACCEPTE"))}
          >
            <Check className="size-3.5" aria-hidden />
            Marquer accepté
          </Bouton>
        )}

        {["ENVOYE", "BROUILLON"].includes(statut) && (
          <Bouton
            variante="discret"
            chargement={enCours === "ref"}
            onClick={() => lancer("ref", () => changerStatutDevis(id, "REFUSE"))}
          >
            <X className="size-3.5" aria-hidden />
            Refusé
          </Bouton>
        )}

        {statut === "ACCEPTE" && peutCommander && (
          <Bouton chargement={enCours === "cmd"} onClick={() => lancer("cmd", () => transformerEnCommande(id))}>
            <ArrowRightLeft className="size-3.5" aria-hidden />
            Transformer en commande
          </Bouton>
        )}

        {statut === "ACCEPTE" && peutFacturer && (
          <Bouton
            variante="secondaire"
            chargement={enCours === "fac"}
            onClick={() => lancer("fac", () => facturerDevisDirect(id))}
          >
            <Receipt className="size-3.5" aria-hidden />
            Facturer directement
          </Bouton>
        )}
      </div>
    </div>
  );
}
