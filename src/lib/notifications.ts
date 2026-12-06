import "server-only";
import { prisma } from "@/lib/prisma";
import { relayerEmailNotification } from "@/lib/email";

/**
 * Système de notifications in-app. Une notification est une alerte adressée à un
 * utilisateur pour une tâche ou un événement important (demande à approuver,
 * incident grave, facture en retard…). Les niveaux élevés sont, en plus, relayés
 * par e-mail si un transport SMTP est configuré (voir `src/lib/email.ts`).
 *
 * Robustesse : la création de notifications ne doit JAMAIS faire échouer
 * l'opération métier qui la déclenche — toute erreur est capturée et journalisée.
 */

export type NiveauNotification = "INFO" | "SUCCES" | "ALERTE" | "CRITIQUE";

/** Niveaux relayés par e-mail (quand un transport est configuré). */
const NIVEAUX_EMAIL: ReadonlySet<NiveauNotification> = new Set(["ALERTE", "CRITIQUE"]);

export type EntreeNotification = {
  type: string;
  niveau?: NiveauNotification;
  titre: string;
  message: string;
  lien?: string | null;
  entite?: string | null;
  entiteId?: string | null;
};

/**
 * Crée une notification pour chaque destinataire (dédoublonnée : pas de doublon
 * NON LU de même type+entité pour un même utilisateur). Relaie par e-mail les
 * niveaux élevés. Jamais bloquant.
 */
export async function notifier(destinataires: string[], entree: EntreeNotification): Promise<number> {
  const uniques = [...new Set(destinataires.filter(Boolean))];
  if (uniques.length === 0) return 0;
  const niveau = entree.niveau ?? "INFO";

  try {
    // Dédoublonnage : on écarte les destinataires ayant déjà une notification non
    // lue identique (même type + même entité) pour éviter le harcèlement.
    let cibles = uniques;
    if (entree.entiteId) {
      const existantes = await prisma.notification.findMany({
        where: { utilisateurId: { in: uniques }, type: entree.type, entiteId: entree.entiteId, lu: false },
        select: { utilisateurId: true },
      });
      const deja = new Set(existantes.map((n) => n.utilisateurId));
      cibles = uniques.filter((id) => !deja.has(id));
    }
    if (cibles.length === 0) return 0;

    await prisma.notification.createMany({
      data: cibles.map((utilisateurId) => ({
        utilisateurId,
        type: entree.type,
        niveau,
        titre: entree.titre,
        message: entree.message,
        lien: entree.lien ?? null,
        entite: entree.entite ?? null,
        entiteId: entree.entiteId ?? null,
      })),
    });

    if (NIVEAUX_EMAIL.has(niveau)) {
      // Relai e-mail best-effort (ne bloque pas) pour les niveaux élevés.
      void relayerAuxDestinataires(cibles, entree, niveau);
    }
    return cibles.length;
  } catch (e) {
    console.error("[notifications] création impossible", e);
    return 0;
  }
}

async function relayerAuxDestinataires(ids: string[], entree: EntreeNotification, niveau: NiveauNotification) {
  try {
    const users = await prisma.utilisateur.findMany({
      where: { id: { in: ids }, actif: true },
      select: { email: true },
    });
    for (const u of users) {
      await relayerEmailNotification(u.email, { ...entree, niveau });
    }
  } catch (e) {
    console.error("[notifications] relai e-mail impossible", e);
  }
}

/**
 * Résout les destinataires d'une notification à partir d'une PERMISSION : tous
 * les utilisateurs actifs dont un rôle porte la permission, plus les super
 * administrateurs. On peut exclure un utilisateur (ex. l'auteur de l'action).
 */
export async function destinatairesParPermission(
  permission: string,
  exclure: string[] = [],
): Promise<string[]> {
  const roles = await prisma.role.findMany({
    where: {
      OR: [{ code: "SUPER_ADMIN" }, { permissions: { some: { permission: { code: permission } } } }],
    },
    select: { id: true },
  });
  if (roles.length === 0) return [];
  const utilisateurs = await prisma.utilisateur.findMany({
    where: {
      actif: true,
      archiveLe: null,
      roles: { some: { roleId: { in: roles.map((r) => r.id) } } },
    },
    select: { id: true },
  });
  const exclus = new Set(exclure);
  return utilisateurs.map((u) => u.id).filter((id) => !exclus.has(id));
}

/** Raccourci : notifier tous les porteurs d'une permission (hors `exclure`). */
export async function notifierParPermission(
  permission: string,
  entree: EntreeNotification,
  exclure: string[] = [],
): Promise<number> {
  const destinataires = await destinatairesParPermission(permission, exclure);
  return notifier(destinataires, entree);
}

// --- Lecture / état (pour l'UI) --------------------------------------------

export async function compterNonLues(utilisateurId: string): Promise<number> {
  return prisma.notification.count({ where: { utilisateurId, lu: false } });
}

export async function listerNotifications(utilisateurId: string, limite = 30) {
  return prisma.notification.findMany({
    where: { utilisateurId },
    orderBy: { creeLe: "desc" },
    take: limite,
  });
}

/** Marque une notification comme lue (scopée à son propriétaire : anti-IDOR). */
export async function marquerLue(id: string, utilisateurId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { id, utilisateurId, lu: false },
    data: { lu: true, luLe: new Date() },
  });
}

export async function marquerToutesLues(utilisateurId: string): Promise<number> {
  const r = await prisma.notification.updateMany({
    where: { utilisateurId, lu: false },
    data: { lu: true, luLe: new Date() },
  });
  return r.count;
}
