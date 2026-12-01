/**
 * Outils communs aux pages de liste : pagination, tri et filtres passes par
 * l'URL. Centralises pour que toutes les listes se comportent pareil.
 */

export const TAILLE_PAGE = 25;

export type ParametresListe = Record<string, string | string[] | undefined>;

export function lireParametre(parametres: ParametresListe, cle: string): string | undefined {
  const valeur = parametres[cle];
  if (Array.isArray(valeur)) return valeur[0];
  return valeur;
}

export function lirePage(parametres: ParametresListe): number {
  const brut = Number(lireParametre(parametres, "page") ?? 1);
  return Number.isFinite(brut) && brut >= 1 ? Math.floor(brut) : 1;
}

/**
 * Tri sur une liste blanche de champs : l'URL ne peut pas injecter un nom de
 * colonne arbitraire dans la requete Prisma.
 */
export function lireTri<T extends string>(
  parametres: ParametresListe,
  champsAutorises: readonly T[],
  defaut: T,
  sensDefaut: "asc" | "desc" = "asc",
): { champ: T; sens: "asc" | "desc" } {
  const champBrut = lireParametre(parametres, "tri") as T | undefined;
  const sensBrut = lireParametre(parametres, "sens");
  return {
    champ: champBrut && champsAutorises.includes(champBrut) ? champBrut : defaut,
    sens: sensBrut === "asc" || sensBrut === "desc" ? sensBrut : sensDefaut,
  };
}

/** Normalise les parametres pour les repasser aux liens de tri et pagination. */
export function parametresSimples(parametres: ParametresListe): Record<string, string | undefined> {
  const resultat: Record<string, string | undefined> = {};
  for (const [cle, valeur] of Object.entries(parametres)) {
    const v = Array.isArray(valeur) ? valeur[0] : valeur;
    if (v) resultat[cle] = v;
  }
  return resultat;
}

export function calculerPagination(total: number, page: number) {
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE));
  const pageSure = Math.min(page, pages);
  return { pages, page: pageSure, skip: (pageSure - 1) * TAILLE_PAGE, take: TAILLE_PAGE };
}

/** Vrai si au moins un filtre est pose (hors tri et pagination). */
export function filtresActifs(parametres: ParametresListe): boolean {
  return Object.entries(parametres).some(
    ([cle, valeur]) => !["page", "tri", "sens"].includes(cle) && Boolean(valeur),
  );
}
