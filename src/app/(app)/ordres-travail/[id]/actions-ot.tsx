"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { Play, CheckCircle2, Lock, X } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, GrilleChamps, Alerte } from "@/components/ui/champ";
import { changerStatutOT, type EtatAction } from "@/app/(app)/projets/operations-actions";

/** Actions du cycle de vie d'un ordre de travail, avec saisie du rapport. */
export function ActionsOT({ id, statut }: { id: string; statut: string }) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState<string | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);
  const [rapport, setRapport] = React.useState(false);
  const [etatRapport, actionRapport] = useActionState(
    changerStatutOT.bind(null, id, "REALISE"),
    {} as EtatAction,
  );

  React.useEffect(() => {
    if (etatRapport.ok) {
      setRapport(false);
      router.refresh();
    }
  }, [etatRapport.ok, router]);

  async function simple(cle: string, cible: string) {
    setEnCours(cle);
    setErreur(null);
    const r = await changerStatutOT(id, cible, {}, new FormData());
    setEnCours(null);
    if (r?.message && !r.ok) setErreur(r.message);
    else router.refresh();
  }

  return (
    <div className="space-y-3">
      {erreur && <Alerte ton="danger">{erreur}</Alerte>}
      <div className="flex flex-wrap gap-2">
        {statut === "PLANIFIE" && (
          <Bouton chargement={enCours === "dem"} onClick={() => simple("dem", "EN_COURS")}>
            <Play className="size-3.5" aria-hidden />
            Démarrer l'intervention
          </Bouton>
        )}
        {statut === "EN_COURS" && !rapport && (
          <Bouton onClick={() => setRapport(true)}>
            <CheckCircle2 className="size-3.5" aria-hidden />
            Clôturer avec rapport
          </Bouton>
        )}
        {statut === "REALISE" && (
          <Bouton variante="secondaire" chargement={enCours === "clo"} onClick={() => simple("clo", "CLOTURE")}>
            <Lock className="size-3.5" aria-hidden />
            Clôturer l'ordre
          </Bouton>
        )}
        {["PLANIFIE", "EN_COURS"].includes(statut) && (
          <Bouton variante="discret" chargement={enCours === "ann"} onClick={() => simple("ann", "ANNULE")}>
            <X className="size-3.5" aria-hidden />
            Annuler
          </Bouton>
        )}
      </div>

      {rapport && (
        <form action={actionRapport} className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-4">
          {etatRapport.message && !etatRapport.ok && <Alerte ton="danger">{etatRapport.message}</Alerte>}
          <Champ nom="compteRendu" libelle="Rapport d'intervention" requis erreur={etatRapport.erreurs?.compteRendu}>
            <Zone required rows={4} placeholder="Opérations réalisées, constats, pièces remplacées, recommandations…" />
          </Champ>
          <GrilleChamps>
            <Champ nom="dateRealisation" libelle="Date de réalisation">
              <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </Champ>
            <Champ nom="heuresPassees" libelle="Heures passées" erreur={etatRapport.erreurs?.heuresPassees}>
              <Saisie type="number" min={0} step="any" placeholder="4" />
            </Champ>
          </GrilleChamps>
          <div className="flex gap-2">
            <BoutonSoumettre libelleEnCours="Enregistrement…">Valider le rapport</BoutonSoumettre>
            <Bouton type="button" variante="secondaire" onClick={() => setRapport(false)}>Annuler</Bouton>
          </div>
        </form>
      )}
    </div>
  );
}
