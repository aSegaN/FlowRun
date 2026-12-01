import "server-only";
import { redirect } from "next/navigation";
import { lireSession, type UtilisateurSession } from "@/lib/session";
import { RESSOURCES } from "@/lib/catalogue";

/**
 * Controle d'acces — toujours cote serveur.
 *
 * Deux verrous independants, tous deux obligatoires :
 *   1. le module portant la ressource doit etre accessible a l'utilisateur
 *      (actif globalement et non restreint pour ses roles) ;
 *   2. l'utilisateur doit porter la permission `ressource.action`.
 *
 * L'interface n'est qu'un reflet : masquer un bouton ne protege rien, c'est
 * cette couche qui autorise. Toute action serveur et tout chargement de page
 * sensible passe par `exigerPermission`.
 */

const MODULE_PAR_RESSOURCE = new Map(RESSOURCES.map((r) => [r.code, r.moduleCode]));

export class ErreurAutorisation extends Error {
  constructor(
    message: string,
    readonly code: "NON_AUTHENTIFIE" | "MODULE_INACTIF" | "PERMISSION_REFUSEE",
  ) {
    super(message);
    this.name = "ErreurAutorisation";
  }
}

export function moduleDeLaPermission(codePermission: string): string | undefined {
  const ressource = codePermission.split(".")[0] ?? "";
  return MODULE_PAR_RESSOURCE.get(ressource);
}

/** Verification sans effet de bord, utilisable pour afficher ou masquer. */
export function peut(session: UtilisateurSession | null, codePermission: string): boolean {
  if (!session) return false;
  const moduleCode = moduleDeLaPermission(codePermission);
  if (moduleCode && !session.modules.has(moduleCode)) return false;
  if (session.estSuperAdmin) return true;
  return session.permissions.has(codePermission);
}

/** Vrai si l'utilisateur porte au moins une des permissions. */
export function peutUneDe(session: UtilisateurSession | null, codes: string[]): boolean {
  return codes.some((c) => peut(session, c));
}

/**
 * Acces aux pieces d'un dossier du personnel (documents rattaches a un
 * collaborateur). `document.lire` est volontairement large ; une piece RH
 * exige en plus un droit dedie : lecture du dossier RH, administration de la
 * GED, ou profil super administrateur. (AUD-004)
 */
export function peutLireDossierRh(session: UtilisateurSession | null): boolean {
  if (!session) return false;
  return (
    Boolean(session.estSuperAdmin) ||
    peut(session, "dossier_rh.lire") ||
    peut(session, "document.administrer")
  );
}

/** Peut administrer la GED (voir les documents C3 « secret »). */
export function peutAdministrerGed(session: UtilisateurSession | null): boolean {
  return Boolean(session?.estSuperAdmin) || peut(session, "document.administrer");
}

/**
 * Filtre Prisma cloisonnant les documents selon la session (CA-03). À appliquer
 * à TOUT accès en liste (page, pagination, export, recherche), exactement comme
 * la route `/api/documents/[id]` cloisonne l'accès unitaire :
 *  - les pièces C3 « secret » exigent l'administration de la GED ;
 *  - les pièces rattachées à un collaborateur (dossier RH) exigent le droit RH.
 * Centralisé ici pour n'avoir qu'une seule source de vérité.
 */
export function filtreDocumentsAutorises(
  session: UtilisateurSession | null,
): import("@prisma/client").Prisma.DocumentWhereInput {
  const conditions: import("@prisma/client").Prisma.DocumentWhereInput[] = [];
  if (!peutAdministrerGed(session)) conditions.push({ NOT: { confidentialite: "C3" } });
  if (!peutLireDossierRh(session)) conditions.push({ collaborateurId: null });
  return conditions.length ? { AND: conditions } : {};
}

export function moduleAccessible(session: UtilisateurSession | null, moduleCode: string): boolean {
  return Boolean(session?.modules.has(moduleCode));
}

/** Renvoie la session ou redirige vers la page de connexion. */
export async function exigerSession(): Promise<UtilisateurSession> {
  const session = await lireSession();
  if (!session) redirect("/connexion");
  return session;
}

/**
 * Renvoie la session apres avoir verifie la permission.
 * Redirige vers /refus en cas de refus — l'utilisateur voit une page claire
 * plutot qu'une erreur brute, et le refus est tracable.
 */
export async function exigerPermission(codePermission: string): Promise<UtilisateurSession> {
  const session = await exigerSession();
  if (!peut(session, codePermission)) {
    redirect(`/refus?p=${encodeURIComponent(codePermission)}`);
  }
  return session;
}

export async function exigerModule(moduleCode: string): Promise<UtilisateurSession> {
  const session = await exigerSession();
  if (!moduleAccessible(session, moduleCode)) {
    redirect(`/refus?m=${encodeURIComponent(moduleCode)}`);
  }
  return session;
}

/**
 * Variante pour les actions serveur : leve au lieu de rediriger, afin que
 * l'action retourne un message d'erreur exploitable par le formulaire.
 */
export async function exigerPermissionAction(codePermission: string): Promise<UtilisateurSession> {
  const session = await lireSession();
  if (!session) throw new ErreurAutorisation("Session expiree. Reconnectez-vous.", "NON_AUTHENTIFIE");
  const moduleCode = moduleDeLaPermission(codePermission);
  if (moduleCode && !session.modules.has(moduleCode)) {
    // CA-05 : tout refus est tracé (couvre les ~98 gardes serveur, pas seulement
    // les 9 actions corrigées). Import différé pour éviter un cycle de modules.
    const { tracer } = await import("@/lib/audit");
    await tracer({
      action: "ACCES_REFUSE", entite: "Action", session,
      resume: `Refus : module « ${moduleCode} » inaccessible pour « ${codePermission} ».`,
    });
    throw new ErreurAutorisation(
      `Le module « ${moduleCode} » n'est pas accessible avec votre profil.`,
      "MODULE_INACTIF",
    );
  }
  if (!session.estSuperAdmin && !session.permissions.has(codePermission)) {
    const { tracer } = await import("@/lib/audit");
    await tracer({
      action: "ACCES_REFUSE", entite: "Action", session,
      resume: `Refus : permission « ${codePermission} » manquante.`,
    });
    throw new ErreurAutorisation(
      "Vous n'avez pas l'autorisation d'effectuer cette operation.",
      "PERMISSION_REFUSEE",
    );
  }
  return session;
}

/**
 * Separation des taches : interdit qu'un meme utilisateur soit a la fois
 * l'emetteur et le validateur d'une piece engageante.
 *
 * Fonction unique de controle — tout point d'application (approbation d'une
 * demande d'achat, validation de maintenance, emission d'une facture) passe
 * par elle, pour garantir un comportement et un message identiques.
 *
 * Perimetre d'application effectif (chaque appelant la branche explicitement) :
 *   - Achats : approbation d'une demande d'achat (approuveur != demandeur) ;
 *   - Equipements : validation d'operation de maintenance ;
 *   - Commercial : emission d'une facture (emetteur != createur de la piece
 *     source), acte qui engage financierement FLOW NRG.
 *
 * Exemption documentee : la creation, l'envoi et l'acceptation d'un devis ne
 * sont pas soumis a la separation des taches — l'acceptation est un acte du
 * client, pas une validation interne. La transformation en commande suit le
 * devis accepte. Le super administrateur est toujours autorise, l'operation
 * etant alors explicitement tracee.
 */
export function controleSeparationDesTaches(
  session: UtilisateurSession,
  creeParId: string | null | undefined,
): { conforme: boolean; message?: string } {
  if (!creeParId) return { conforme: true };
  if (creeParId !== session.id) return { conforme: true };
  if (session.estSuperAdmin) {
    return {
      conforme: true,
      message:
        "Validation par le createur de la piece, autorisee au titre du profil super administrateur. L'operation est tracee.",
    };
  }
  return {
    conforme: false,
    message:
      "Separation des taches : la validation doit etre faite par une personne differente de celle qui a saisi la piece.",
  };
}
