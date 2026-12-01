import * as React from "react";
import { cn } from "@/lib/utils";

export type TonBadge = "neutre" | "info" | "succes" | "attention" | "danger" | "marque";

const TONS: Record<TonBadge, string> = {
  neutre: "bg-[var(--neutre-fond)] text-[var(--neutre-texte)]",
  info: "bg-[var(--info-fond)] text-[var(--info-texte)]",
  succes: "bg-[var(--succes-fond)] text-[var(--succes-texte)]",
  attention: "bg-[var(--attention-fond)] text-[var(--attention-texte)]",
  danger: "bg-[var(--danger-fond)] text-[var(--danger-texte)]",
  marque: "bg-[var(--accent-doux)] text-[var(--accent-contraste)]",
};

export function Badge({
  ton = "neutre",
  className,
  point,
  ...reste
}: React.HTMLAttributes<HTMLSpanElement> & { ton?: TonBadge; point?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] leading-5 font-medium whitespace-nowrap",
        TONS[ton],
        className,
      )}
      {...reste}
    >
      {point && <span className="size-1.5 rounded-full bg-current opacity-80" aria-hidden />}
      {reste.children}
    </span>
  );
}

/** Correspondance statut -> ton, partagee par tous les modules. */
export const TON_PAR_STATUT: Record<string, TonBadge> = {
  // Cycle de vie generique
  BROUILLON: "neutre",
  EN_PREPARATION: "info",
  EN_COURS: "info",
  SUSPENDU: "attention",
  LIVRE: "succes",
  CLOTURE: "neutre",
  ANNULE: "danger",
  // Pieces
  EMIS: "info",
  ENVOYE: "info",
  ACCEPTE: "succes",
  REFUSE: "danger",
  VALIDE: "succes",
  PARTIEL: "attention",
  PAYE: "succes",
  IMPAYE: "danger",
  EN_RETARD: "danger",
  EN_ATTENTE: "attention",
  // Equipements
  DISPONIBLE: "succes",
  AFFECTE: "info",
  MAINTENANCE: "attention",
  HORS_SERVICE: "danger",
  CEDE: "neutre",
  // Sites de projet
  A_PLANIFIER: "neutre",
  REALISE: "info",
  RECEPTIONNE: "succes",
  RESERVE: "attention",
  // Audit
  CONNEXION: "info",
  ECHEC_CONNEXION: "danger",
  DECONNEXION: "neutre",
  CREATION: "succes",
  MODIFICATION: "info",
  SUPPRESSION: "danger",
  VALIDATION: "succes",
  ANNULATION: "attention",
  EXPORT: "neutre",
  ACCES_REFUSE: "danger",
  PARAMETRAGE: "marque",
};

export function BadgeStatut({
  statut,
  libelle,
  className,
}: {
  statut: string;
  libelle?: string;
  className?: string;
}) {
  return (
    <Badge ton={TON_PAR_STATUT[statut] ?? "neutre"} point className={className}>
      {libelle ?? statut}
    </Badge>
  );
}
