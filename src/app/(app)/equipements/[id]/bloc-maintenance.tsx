"use client";

import * as React from "react";
import { useActionState } from "react";
import { Plus, X, Wrench, ShieldCheck } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, Zone, GrilleChamps, Alerte } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatMontant } from "@/lib/utils";
import {
  TYPES_MAINTENANCE, LIBELLE_TYPE_MAINTENANCE,
  RESULTATS_MAINTENANCE, LIBELLE_RESULTAT_MAINTENANCE,
  LIBELLE_STATUT_MAINTENANCE,
} from "@/lib/validation";
import {
  declarerMaintenance, enregistrerCompteRendu, validerMaintenance, annulerMaintenance,
  type EtatMaintenance,
} from "../maintenance-actions";

const INITIAL: EtatMaintenance = {};

export type FicheMaintenance = {
  id: string;
  numero: string;
  type: string;
  statut: string;
  datePrevue: string | null;
  dateRealisation: string | null;
  intervenant: string | null;
  compteRendu: string | null;
  resultat: string | null;
  prochaineEcheance: string | null;
  cout: number | null;
  valideLe: string | null;
};

const TON_STATUT: Record<string, "neutre" | "info" | "attention" | "succes" | "danger"> = {
  PLANIFIEE: "info",
  REALISEE: "attention",
  VALIDEE: "succes",
  ANNULEE: "neutre",
};
const TON_RESULTAT: Record<string, "succes" | "danger" | "attention"> = {
  CONFORME: "succes",
  NON_CONFORME: "danger",
  A_SURVEILLER: "attention",
};

const OUVERTS = ["PLANIFIEE", "REALISEE"];

export function BlocMaintenance({
  equipementId,
  fiches,
  peutDeclarer,
  peutValider,
}: {
  equipementId: string;
  fiches: FicheMaintenance[];
  peutDeclarer: boolean;
  peutValider: boolean;
}) {
  const [declarer, setDeclarer] = React.useState(false);
  const aUneFicheOuverte = fiches.some((f) => OUVERTS.includes(f.statut));
  const peutOuvrir = peutDeclarer && !aUneFicheOuverte;

  return (
    <Carte>
      <EnTeteCarte
        titre={
          <span className="flex items-center gap-2">
            <Wrench className="size-4 text-[var(--texte-doux)]" aria-hidden />
            Maintenance et calibrage
          </span>
        }
        description="La validation d'une fiche conditionne le retour de l'équipement en service."
        action={
          peutOuvrir && !declarer ? (
            <Bouton taille="sm" onClick={() => setDeclarer(true)}>
              <Plus className="size-3.5" aria-hidden />
              Déclarer une maintenance
            </Bouton>
          ) : undefined
        }
      />
      <CorpsCarte className="space-y-3">
        {declarer && (
          <FormDeclaration equipementId={equipementId} onFini={() => setDeclarer(false)} />
        )}
        {fiches.length === 0 && !declarer ? (
          <p className="py-2 text-[13px] text-[var(--texte-faible)]">
            Aucune maintenance enregistrée. Déclarez une intervention pour tracer son compte rendu et
            sa validation.
          </p>
        ) : (
          fiches.map((f) => (
            <LigneFiche key={f.id} fiche={f} peutDeclarer={peutDeclarer} peutValider={peutValider} />
          ))
        )}
      </CorpsCarte>
    </Carte>
  );
}

function FormDeclaration({ equipementId, onFini }: { equipementId: string; onFini: () => void }) {
  const [etat, action] = useActionState(declarerMaintenance.bind(null, equipementId), INITIAL);
  const form = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (etat.ok) { form.current?.reset(); onFini(); } }, [etat.ok, onFini]);

  return (
    <form ref={form} action={action} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--bordure)] bg-[var(--surface-douce)] p-3">
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
      <GrilleChamps>
        <Champ nom="type" libelle="Type d'intervention">
          <Liste name="type" defaultValue="PREVENTIVE">
            {TYPES_MAINTENANCE.map((t) => (<option key={t} value={t}>{LIBELLE_TYPE_MAINTENANCE[t]}</option>))}
          </Liste>
        </Champ>
        <Champ nom="datePrevue" libelle="Date prévue" aide="Par défaut : l'échéance de maintenance.">
          <Saisie type="date" />
        </Champ>
        <Champ nom="intervenant" libelle="Intervenant / prestataire" pleineLargeur>
          <Saisie placeholder="Technicien interne ou société de maintenance" />
        </Champ>
      </GrilleChamps>
      <div className="flex justify-end gap-2">
        <Bouton type="button" taille="sm" variante="secondaire" onClick={onFini}>Annuler</Bouton>
        <BoutonSoumettre taille="sm">Mettre en maintenance</BoutonSoumettre>
      </div>
    </form>
  );
}

function LigneFiche({
  fiche,
  peutDeclarer,
  peutValider,
}: {
  fiche: FicheMaintenance;
  peutDeclarer: boolean;
  peutValider: boolean;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--bordure)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="font-mono text-[12px] text-[var(--texte-faible)]">{fiche.numero}</span>
          <span className="text-[13px] font-medium text-[var(--texte)]">
            {LIBELLE_TYPE_MAINTENANCE[fiche.type] ?? fiche.type}
          </span>
        </span>
        <Badge ton={TON_STATUT[fiche.statut] ?? "neutre"}>
          {LIBELLE_STATUT_MAINTENANCE[fiche.statut] ?? fiche.statut}
        </Badge>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] text-[var(--texte-doux)]">
        {fiche.datePrevue && (
          <div className="flex justify-between gap-2"><dt>Prévue</dt><dd>{formatDate(fiche.datePrevue)}</dd></div>
        )}
        {fiche.dateRealisation && (
          <div className="flex justify-between gap-2"><dt>Réalisée</dt><dd>{formatDate(fiche.dateRealisation)}</dd></div>
        )}
        {fiche.intervenant && (
          <div className="flex justify-between gap-2"><dt>Intervenant</dt><dd className="truncate">{fiche.intervenant}</dd></div>
        )}
        {fiche.resultat && (
          <div className="flex items-center justify-between gap-2">
            <dt>Résultat</dt>
            <dd><Badge ton={TON_RESULTAT[fiche.resultat] ?? "neutre"}>{LIBELLE_RESULTAT_MAINTENANCE[fiche.resultat] ?? fiche.resultat}</Badge></dd>
          </div>
        )}
        {fiche.prochaineEcheance && (
          <div className="flex justify-between gap-2"><dt>Prochaine échéance</dt><dd>{formatDate(fiche.prochaineEcheance)}</dd></div>
        )}
        {fiche.cout != null && (
          <div className="flex justify-between gap-2"><dt>Coût</dt><dd>{formatMontant(fiche.cout)}</dd></div>
        )}
      </dl>

      {fiche.compteRendu && (
        <p className="mt-2 rounded-[var(--radius-sm)] bg-[var(--surface-douce)] px-3 py-2 text-[12.5px] whitespace-pre-line text-[var(--texte-doux)]">
          {fiche.compteRendu}
        </p>
      )}

      {/* Actions selon le statut */}
      {fiche.statut === "PLANIFIEE" && peutDeclarer && <FormCompteRendu fiche={fiche} />}
      {OUVERTS.includes(fiche.statut) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {fiche.statut === "REALISEE" && peutDeclarer && <FormCompteRendu fiche={fiche} compact />}
          {fiche.statut === "REALISEE" && peutValider && <BoutonValider id={fiche.id} />}
          {peutDeclarer && <BoutonAnnuler id={fiche.id} />}
        </div>
      )}
    </div>
  );
}

function FormCompteRendu({ fiche, compact }: { fiche: FicheMaintenance; compact?: boolean }) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(enregistrerCompteRendu.bind(null, fiche.id), INITIAL);
  const form = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (etat.ok) setOuvert(false); }, [etat.ok]);

  if (compact && !ouvert) {
    return <Bouton taille="sm" variante="secondaire" onClick={() => setOuvert(true)}>Modifier le compte rendu</Bouton>;
  }
  if (!ouvert && !compact) {
    return (
      <div className="mt-2">
        <Bouton taille="sm" onClick={() => setOuvert(true)}>Renseigner le compte rendu</Bouton>
      </div>
    );
  }

  return (
    <form ref={form} action={action} className="mt-3 space-y-3 border-t border-[var(--bordure)] pt-3">
      {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}
      <GrilleChamps>
        <Champ nom="dateRealisation" libelle="Date de réalisation" requis erreur={etat.erreurs?.dateRealisation}>
          <Saisie type="date" required defaultValue={fiche.dateRealisation?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} />
        </Champ>
        <Champ nom="resultat" libelle="Résultat" requis erreur={etat.erreurs?.resultat}>
          <Liste name="resultat" required defaultValue={fiche.resultat ?? ""}>
            <option value="">— Choisir —</option>
            {RESULTATS_MAINTENANCE.map((r) => (<option key={r} value={r}>{LIBELLE_RESULTAT_MAINTENANCE[r]}</option>))}
          </Liste>
        </Champ>
        <Champ nom="prochaineEcheance" libelle="Prochaine échéance" aide="Repoussée à la validation." erreur={etat.erreurs?.prochaineEcheance}>
          <Saisie type="date" defaultValue={fiche.prochaineEcheance?.slice(0, 10) ?? ""} />
        </Champ>
        <Champ nom="cout" libelle="Coût (F CFA)" erreur={etat.erreurs?.cout}>
          <Saisie type="number" min={0} step={1} defaultValue={fiche.cout ?? ""} />
        </Champ>
        <Champ nom="compteRendu" libelle="Compte rendu d'intervention" requis erreur={etat.erreurs?.compteRendu} pleineLargeur>
          <Zone rows={3} required placeholder="Travaux réalisés, pièces changées, mesures de calibrage…" defaultValue={fiche.compteRendu ?? ""} />
        </Champ>
      </GrilleChamps>
      <div className="flex justify-end gap-2">
        <Bouton type="button" taille="sm" variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Bouton>
        <BoutonSoumettre taille="sm">Enregistrer le compte rendu</BoutonSoumettre>
      </div>
    </form>
  );
}

function BoutonValider({ id }: { id: string }) {
  const [etat, action] = useActionState(validerMaintenance.bind(null, id), INITIAL);
  return (
    <form action={action} className="contents">
      <BoutonSoumettre taille="sm" libelleEnCours="Validation…">
        <ShieldCheck className="size-3.5" aria-hidden />
        Valider
      </BoutonSoumettre>
      {etat.message && !etat.ok && (
        <span className="w-full text-[12px] text-[var(--danger-texte)]">{etat.message}</span>
      )}
    </form>
  );
}

function BoutonAnnuler({ id }: { id: string }) {
  const [, action] = useActionState(annulerMaintenance.bind(null, id), INITIAL);
  return (
    <form action={action} className="contents">
      <Bouton type="submit" taille="sm" variante="discret">
        <X className="size-3.5" aria-hidden />
        Annuler la fiche
      </Bouton>
    </form>
  );
}
