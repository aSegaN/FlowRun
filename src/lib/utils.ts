import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Montant entier en XOF -> "1 250 000 F CFA" */
export function formatMontant(valeur: number | null | undefined, avecDevise = true): string {
  const n = Math.round(Number(valeur ?? 0));
  const corps = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);
  return avecDevise ? `${corps} F CFA` : corps;
}

/** Version compacte pour les tuiles : 1,3 M F CFA */
export function formatMontantCompact(valeur: number | null | undefined): string {
  const n = Math.round(Number(valeur ?? 0));
  const abs = Math.abs(n);
  const signe = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${signe}${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} Md`;
  if (abs >= 1_000_000) return `${signe}${(abs / 1_000_000).toFixed(1).replace(".", ",")} M`;
  if (abs >= 1_000) return `${signe}${(abs / 1_000).toFixed(0)} k`;
  return `${signe}${abs}`;
}

export function formatNombre(valeur: number | null | undefined, decimales = 2): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  }).format(Number(valeur ?? 0));
}

const FUSEAU = "Africa/Dakar";

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric", timeZone: FUSEAU,
  }).format(date);
}

export function formatDateLongue(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU,
  }).format(date);
}

export function formatDateHeure(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: FUSEAU,
  }).format(date);
}

/** "il y a 3 jours" — pour les fils d'activite */
export function formatRelatif(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = Date.now() - date.getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "a l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  if (j < 31) return `il y a ${j} j`;
  return formatDate(date);
}

export function initiales(prenom?: string | null, nom?: string | null): string {
  return `${(prenom ?? "").charAt(0)}${(nom ?? "").charAt(0)}`.toUpperCase() || "?";
}

/** Retire les accents et normalise pour une recherche insensible a la casse. */
export function normaliser(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function listeDepuisTexte(v: string | null | undefined): string[] {
  if (!v) return [];
  return v.split(",").map((x) => x.trim()).filter(Boolean);
}

export function texteDepuisListe(v: string[] | null | undefined): string {
  return (v ?? []).map((x) => x.trim()).filter(Boolean).join(",");
}
