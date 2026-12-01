/**
 * Limitation anti-force-brute PAR ADRESSE IP (AUD-006), en complément du
 * verrouillage par compte (`actions-auth.ts`). Objectif : empêcher qu'une même
 * IP balaie de nombreux comptes (chaque compte autorise 5 essais, mais une IP
 * ne doit pas pouvoir enchaîner des centaines de tentatives sur des comptes
 * différents).
 *
 * Fenêtre glissante en mémoire du processus : adapté à un déploiement mono-
 * instance (le cas de FlowNRG). Pour un déploiement multi-instances, remplacer
 * le registre par un store partagé (Redis) — l'interface resterait la même.
 *
 * Logique pure et injectable (`maintenant`, `registre`) pour être testable sans
 * horloge réelle.
 */

export const MAX_TENTATIVES_IP = 20;
export const FENETRE_MS = 15 * 60 * 1000; // 15 minutes

export type RegistreTentatives = Map<string, number[]>;

const registreParDefaut: RegistreTentatives = new Map();

export type ResultatThrottle = { autorise: boolean; resteSecondes: number };

/**
 * Enregistre une tentative pour `ip` et indique si elle est autorisée. Au-delà
 * de `MAX_TENTATIVES_IP` dans la fenêtre, l'IP est refusée jusqu'à expiration de
 * la plus ancienne tentative retenue.
 */
export function enregistrerTentativeIp(
  ip: string,
  maintenant: number = Date.now(),
  registre: RegistreTentatives = registreParDefaut,
): ResultatThrottle {
  const limite = maintenant - FENETRE_MS;
  const recentes = (registre.get(ip) ?? []).filter((t) => t > limite);
  recentes.push(maintenant);
  registre.set(ip, recentes);

  if (recentes.length > MAX_TENTATIVES_IP) {
    const plusAncienne = recentes[0]!;
    const resteSecondes = Math.max(1, Math.ceil((plusAncienne + FENETRE_MS - maintenant) / 1000));
    return { autorise: false, resteSecondes };
  }
  return { autorise: true, resteSecondes: 0 };
}

/** Réinitialise le compteur d'une IP (après une connexion réussie). */
export function reinitialiserIp(ip: string, registre: RegistreTentatives = registreParDefaut): void {
  registre.delete(ip);
}

/** Vide tout le registre (tests). */
export function _reinitialiserRegistre(registre: RegistreTentatives = registreParDefaut): void {
  registre.clear();
}
