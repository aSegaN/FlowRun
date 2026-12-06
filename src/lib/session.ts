import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { empreinteJeton, genererJetonSession } from "@/lib/mdp";

export const NOM_COOKIE = "flowrun_session";
const DUREE_MS = 1000 * 60 * 60 * 12; // 12 h

export type UtilisateurSession = {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  fonction: string | null;
  roles: { id: string; code: string; libelle: string }[];
  permissions: Set<string>;
  /** Codes des modules reellement accessibles (actifs ET non restreints). */
  modules: Set<string>;
  estSuperAdmin: boolean;
};

/**
 * Détermine les modules accessibles (logique pure, testable — CA-13).
 *
 * Règle « deny by default » : un module noyau est toujours accessible ; un module
 * non-noyau l'est si **au moins un** des rôles de l'utilisateur n'est pas restreint
 * dessus. Un utilisateur **sans rôle** n'obtient donc que les modules noyau (plus
 * de fail-open). Le super administrateur garde tous les modules actifs.
 */
export function calculerModulesAccessibles(
  idsRoles: Set<string>,
  modules: { code: string; noyau: boolean; restrictions: { roleId: string }[] }[],
  estSuperAdmin: boolean,
): Set<string> {
  const accessibles = new Set<string>();
  for (const m of modules) {
    if (m.noyau) {
      accessibles.add(m.code);
      continue;
    }
    const rolesRestreints = new Set(m.restrictions.map((r) => r.roleId));
    const auMoinsUnRoleOuvert = [...idsRoles].some((id) => !rolesRestreints.has(id));
    if (auMoinsUnRoleOuvert) accessibles.add(m.code);
  }
  if (estSuperAdmin) for (const m of modules) accessibles.add(m.code);
  return accessibles;
}

export async function ouvrirSession(utilisateurId: string) {
  const jeton = genererJetonSession();
  const entetes = await headers();
  await prisma.session.create({
    data: {
      tokenEmpreinte: empreinteJeton(jeton),
      utilisateurId,
      adresseIp: entetes.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      agent: entetes.get("user-agent")?.slice(0, 250) ?? null,
      expireLe: new Date(Date.now() + DUREE_MS),
    },
  });
  const magasin = await cookies();
  magasin.set(NOM_COOKIE, jeton, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(DUREE_MS / 1000),
  });
}

export async function fermerSession() {
  const magasin = await cookies();
  const jeton = magasin.get(NOM_COOKIE)?.value;
  if (jeton) {
    await prisma.session
      .updateMany({
        where: { tokenEmpreinte: empreinteJeton(jeton), revoqueLe: null },
        data: { revoqueLe: new Date() },
      })
      .catch(() => undefined);
  }
  magasin.delete(NOM_COOKIE);
}

/**
 * Charge la session courante. Memorisee par requete (cache React) : appelable
 * librement dans la mise en page et les pages sans multiplier les acces base.
 */
export const lireSession = cache(async (): Promise<UtilisateurSession | null> => {
  const magasin = await cookies();
  const jeton = magasin.get(NOM_COOKIE)?.value;
  if (!jeton) return null;

  const session = await prisma.session.findUnique({
    where: { tokenEmpreinte: empreinteJeton(jeton) },
    include: {
      utilisateur: {
        include: {
          roles: {
            include: { role: { include: { permissions: { include: { permission: true } } } } },
          },
        },
      },
    },
  });

  if (!session || session.revoqueLe || session.expireLe < new Date()) return null;
  const u = session.utilisateur;
  if (!u.actif || u.archiveLe) return null;

  const roles = u.roles.map((r) => ({ id: r.role.id, code: r.role.code, libelle: r.role.libelle }));
  const estSuperAdmin = roles.some((r) => r.code === "SUPER_ADMIN");

  const permissions = new Set<string>();
  for (const ur of u.roles) {
    for (const rp of ur.role.permissions) permissions.add(rp.permission.code);
  }

  // Modules : actifs globalement, moins ceux restreints pour TOUS les roles
  // portes par l'utilisateur. Un seul role non restreint suffit a ouvrir.
  const modules = await prisma.module.findMany({
    where: { actif: true },
    include: { restrictions: true },
  });
  const idsRoles = new Set(u.roles.map((r) => r.roleId));
  const modulesAccessibles = calculerModulesAccessibles(idsRoles, modules, estSuperAdmin);

  return {
    id: u.id,
    email: u.email,
    nom: u.nom,
    prenom: u.prenom,
    fonction: u.fonction,
    roles,
    permissions,
    modules: modulesAccessibles,
    estSuperAdmin,
  };
});

export async function purgerSessionsExpirees() {
  await prisma.session.deleteMany({
    where: { expireLe: { lt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7) } },
  });
}
