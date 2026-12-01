import * as React from "react";
import { cn } from "@/lib/utils";

const BASE_CHAMP = cn(
  "w-full rounded-[var(--radius-md)] border border-[var(--bordure-forte)] bg-[var(--surface)]",
  "px-3 text-sm text-[var(--texte)] placeholder:text-[var(--texte-faible)]",
  "transition-colors outline-none",
  "focus:border-[var(--accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]",
  "disabled:cursor-not-allowed disabled:bg-[var(--surface-douce)] disabled:text-[var(--texte-faible)]",
  "aria-[invalid=true]:border-[var(--danger-texte)] aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-[color-mix(in_srgb,var(--danger-texte)_18%,transparent)]",
);

export const Saisie = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Saisie({ className, ...reste }, ref) {
    return <input ref={ref} className={cn(BASE_CHAMP, "h-9.5", className)} {...reste} />;
  },
);

export const Zone = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Zone({ className, rows = 3, ...reste }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(BASE_CHAMP, "py-2 leading-6", className)} {...reste} />;
  },
);

export const Liste = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Liste({ className, children, ...reste }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(BASE_CHAMP, "h-9.5 cursor-pointer appearance-none pr-9", className)}
          {...reste}
        >
          {children}
        </select>
        <svg
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[var(--texte-faible)]"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden
        >
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  },
);

export function Etiquette({
  className,
  requis,
  children,
  ...reste
}: React.LabelHTMLAttributes<HTMLLabelElement> & { requis?: boolean }) {
  return (
    <label className={cn("block text-[13px] font-medium text-[var(--texte)]", className)} {...reste}>
      {children}
      {requis && (
        <span className="ml-1 text-[var(--danger-texte)]" aria-hidden>
          *
        </span>
      )}
    </label>
  );
}

/**
 * Enveloppe standard d'un champ : etiquette, aide, erreur.
 * Cable automatiquement aria-invalid et aria-describedby.
 */
export function Champ({
  nom,
  libelle,
  aide,
  erreur,
  requis,
  className,
  children,
  pleineLargeur,
}: {
  nom: string;
  libelle: string;
  aide?: React.ReactNode;
  erreur?: string;
  requis?: boolean;
  className?: string;
  children: React.ReactNode;
  pleineLargeur?: boolean;
}) {
  const idAide = aide ? `${nom}-aide` : undefined;
  const idErreur = erreur ? `${nom}-erreur` : undefined;
  const decrit = [idAide, idErreur].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", pleineLargeur && "sm:col-span-2", className)}>
      <Etiquette htmlFor={nom} requis={requis}>
        {libelle}
      </Etiquette>
      {/* Le cablage automatique ne s'applique qu'a un controle direct : si le
          champ est enveloppe (bouton « afficher le mot de passe », prefixe…),
          l'appelant pose lui-meme id et name sur le controle reel. */}
      {React.isValidElement(children) && children.type !== "div"
        ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            id: nom,
            name: (children.props as Record<string, unknown>).name ?? nom,
            "aria-invalid": erreur ? true : undefined,
            "aria-describedby": decrit,
          })
        : children}
      {aide && !erreur && (
        <p id={idAide} className="text-[12px] leading-5 text-[var(--texte-faible)]">
          {aide}
        </p>
      )}
      {erreur && (
        <p id={idErreur} role="alert" className="text-[12px] leading-5 font-medium text-[var(--danger-texte)]">
          {erreur}
        </p>
      )}
    </div>
  );
}

export function GrilleChamps({ className, ...reste }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2", className)} {...reste} />;
}

export function SectionFormulaire({
  titre,
  description,
  children,
  className,
}: {
  titre: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-4", className)}>
      <div>
        <h3 className="text-[13px] font-semibold tracking-wide text-[var(--texte-doux)] uppercase">
          {titre}
        </h3>
        {description && <p className="mt-1 text-[13px] text-[var(--texte-faible)]">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Interrupteur({
  nom,
  libelle,
  description,
  defautCoche,
  disabled,
}: {
  nom: string;
  libelle: string;
  description?: string;
  defautCoche?: boolean;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-[var(--bordure)] p-3 transition-colors",
        "hover:bg-[var(--surface-survol)] has-checked:border-[var(--accent)] has-checked:bg-[var(--accent-doux)]",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input
        type="checkbox"
        name={nom}
        value="on"
        defaultChecked={defautCoche}
        disabled={disabled}
        className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--texte)]">{libelle}</span>
        {description && (
          <span className="mt-0.5 block text-[12.5px] leading-5 text-[var(--texte-doux)]">{description}</span>
        )}
      </span>
    </label>
  );
}

/** Bandeau d'erreur ou d'information en tete de formulaire. */
export function Alerte({
  ton = "danger",
  titre,
  children,
  className,
}: {
  ton?: "danger" | "attention" | "info" | "succes";
  titre?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const styles = {
    danger: "bg-[var(--danger-fond)] text-[var(--danger-texte)]",
    attention: "bg-[var(--attention-fond)] text-[var(--attention-texte)]",
    info: "bg-[var(--info-fond)] text-[var(--info-texte)]",
    succes: "bg-[var(--succes-fond)] text-[var(--succes-texte)]",
  }[ton];

  return (
    <div role="alert" className={cn("rounded-[var(--radius-md)] px-4 py-3 text-[13px] leading-5", styles, className)}>
      {titre && <p className="font-semibold">{titre}</p>}
      {children && <div className={cn(titre && "mt-1")}>{children}</div>}
    </div>
  );
}
