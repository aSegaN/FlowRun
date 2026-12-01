"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { LIBELLE_AVIS, AVIS_RECEPTION } from "@/lib/operations";
import { cn } from "@/lib/utils";
import { creerPv, type EtatAction } from "../../operations-actions";

const ETAT_INITIAL: EtatAction = {};

export function FormulairePv({
  projetId,
  sites,
  prochainNumero,
}: {
  projetId: string;
  sites: { id: string; nom: string; code: string }[];
  prochainNumero: string;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(creerPv, ETAT_INITIAL);
  const [selection, setSelection] = React.useState<Record<string, string>>({}); // siteId -> avis ("" = non inclus)

  function basculer(siteId: string) {
    setSelection((s) => {
      const copie = { ...s };
      if (copie[siteId]) delete copie[siteId];
      else copie[siteId] = "ACCEPTE";
      return copie;
    });
  }

  const payload = JSON.stringify(
    Object.entries(selection).map(([siteId, avis]) => ({ siteId, avis })),
  );

  if (!ouvert) {
    return (
      <Bouton onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden />
        Nouveau PV de réception
      </Bouton>
    );
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte
        titre="Nouveau PV de réception"
        description={`Numéro attribué à l'enregistrement (prochain : ${prochainNumero}). Sélectionnez les sites réceptionnés.`}
        action={<Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}><X className="size-4" /></Bouton>}
      />
      <form action={action}>
        <input type="hidden" name="projetId" value={projetId} />
        <input type="hidden" name="sites" value={payload} />
        <CorpsCarte className="space-y-5">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <GrilleChamps>
            <Champ nom="date" libelle="Date du PV">
              <Saisie type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </Champ>
            <Champ nom="objet" libelle="Objet">
              <Saisie placeholder="Réception des travaux — lot 3" />
            </Champ>
            <Champ nom="signataireClient" libelle="Signataire client">
              <Saisie placeholder="M. Diagne, Directeur des opérations" />
            </Champ>
            <Champ nom="signataireEntreprise" libelle="Signataire FLOW NRG">
              <Saisie placeholder="O. Ba, Chef de projet" />
            </Champ>
          </GrilleChamps>

          <div>
            <p className="mb-2 text-[13px] font-semibold tracking-wide text-[var(--texte-doux)] uppercase">
              Sites réceptionnés
            </p>
            {etat.erreurs?.sites && <p role="alert" className="mb-2 text-[12px] font-medium text-[var(--danger-texte)]">{etat.erreurs.sites}</p>}
            {sites.length === 0 ? (
              <p className="text-[13px] text-[var(--texte-doux)]">Ce projet n'a aucun site rattaché.</p>
            ) : (
              <ul className="space-y-2">
                {sites.map((s) => {
                  const inclus = Boolean(selection[s.id]);
                  return (
                    <li key={s.id} className={cn("rounded-[var(--radius-md)] border p-3 transition-colors", inclus ? "border-[var(--accent)] bg-[var(--accent-doux)]" : "border-[var(--bordure)]")}>
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex cursor-pointer items-center gap-2.5">
                          <input type="checkbox" checked={inclus} onChange={() => basculer(s.id)} className="size-4 accent-[var(--accent)]" />
                          <span className="text-[13.5px] font-medium text-[var(--texte)]">{s.nom}</span>
                          <span className="text-[12px] text-[var(--texte-faible)]">{s.code}</span>
                        </label>
                        {inclus && (
                          <Liste
                            aria-label={`Avis pour ${s.nom}`}
                            value={selection[s.id]}
                            onChange={(e) => setSelection((sel) => ({ ...sel, [s.id]: e.target.value }))}
                            className="h-8 w-auto text-[12.5px]"
                          >
                            {AVIS_RECEPTION.map((a) => (<option key={a} value={a}>{LIBELLE_AVIS[a]}</option>))}
                          </Liste>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Champ nom="observations" libelle="Observations">
            <Zone rows={2} placeholder="Conditions particulières, points d'attention…" />
          </Champ>
        </CorpsCarte>
        <PiedCarte>
          <Bouton type="button" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
          <BoutonSoumettre>Créer le PV</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
