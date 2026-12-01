"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { PackageCheck, Check, Receipt } from "lucide-react";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Alerte } from "@/components/ui/champ";
import { confirmerCommande, receptionnerCommande, facturerFournisseur, type EtatAction } from "../../actions";

export function ActionsCommandeF({
  id,
  statut,
  peutRecevoir,
  peutFacturer,
  echeanceDefaut,
}: {
  id: string;
  statut: string;
  peutRecevoir: boolean;
  peutFacturer: boolean;
  echeanceDefaut: string;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = React.useState<string | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);
  const [factureOuverte, setFactureOuverte] = React.useState(false);
  const [etatFacture, actionFacture] = useActionState(facturerFournisseur.bind(null, id), {} as EtatAction);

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
        {statut === "ENVOYEE" && peutRecevoir && (
          <Bouton variante="secondaire" chargement={enCours === "conf"} onClick={() => lancer("conf", () => confirmerCommande(id))}>
            <Check className="size-3.5" aria-hidden />
            Marquer confirmée
          </Bouton>
        )}
        {["ENVOYEE", "CONFIRMEE"].includes(statut) && peutRecevoir && (
          <Bouton chargement={enCours === "rec"} onClick={() => lancer("rec", () => receptionnerCommande(id))}>
            <PackageCheck className="size-3.5" aria-hidden />
            Réceptionner
          </Bouton>
        )}
        {["CONFIRMEE", "RECEPTIONNEE"].includes(statut) && peutFacturer && !factureOuverte && (
          <Bouton variante="secondaire" onClick={() => setFactureOuverte(true)}>
            <Receipt className="size-3.5" aria-hidden />
            Enregistrer la facture
          </Bouton>
        )}
      </div>

      {factureOuverte && (
        <form action={actionFacture} className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-4">
          {etatFacture.message && !etatFacture.ok && <Alerte ton="danger">{etatFacture.message}</Alerte>}
          <Champ nom="reference" libelle="N° de facture du fournisseur" requis erreur={etatFacture.erreurs?.reference}>
            <Saisie required spellCheck={false} placeholder="FACT-EED-2026-0441" />
          </Champ>
          <Champ nom="dateEcheance" libelle="Échéance de paiement" erreur={etatFacture.erreurs?.dateEcheance}>
            <Saisie type="date" defaultValue={echeanceDefaut} />
          </Champ>
          <div className="flex gap-2">
            <BoutonSoumettre libelleEnCours="Enregistrement…">Enregistrer la facture</BoutonSoumettre>
            <Bouton type="button" variante="secondaire" onClick={() => setFactureOuverte(false)}>Annuler</Bouton>
          </div>
        </form>
      )}
    </div>
  );
}
