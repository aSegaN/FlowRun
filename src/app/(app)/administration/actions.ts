"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaSociete, schemaUtilisateur, schemaRole, erreursDeChamps } from "@/lib/validation";
import { hacherMotDePasse, evaluerMotDePasse, genererJetonSession } from "@/lib/mdp";
import { tracer, diff } from "@/lib/audit";
import { listeDepuisTexte } from "@/lib/utils";

export type EtatAction = {
  ok?: boolean;
  message?: string;
  erreurs?: Record<string, string>;
  /** Mot de passe provisoire a remettre en main propre, affiche une seule fois. */
  motDePasseProvisoire?: string;
};

// ===========================================================================
// Parametres de la societe
// ===========================================================================

export async function enregistrerSociete(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("societe.modifier");
    const analyse = schemaSociete.safeParse({
      raisonSociale: donnees.get("raisonSociale"),
      nomCommercial: donnees.get("nomCommercial"),
      formeJuridique: donnees.get("formeJuridique"),
      ninea: donnees.get("ninea"),
      rccm: donnees.get("rccm"),
      adresse: donnees.get("adresse"),
      commune: donnees.get("commune"),
      departement: donnees.get("departement"),
      region: donnees.get("region"),
      pays: donnees.get("pays") || "Senegal",
      telephone: donnees.get("telephone"),
      email: donnees.get("email"),
      siteWeb: donnees.get("siteWeb"),
      assujettiTva: donnees.get("assujettiTva") === "on",
      tauxTva: donnees.get("tauxTva") || 18,
      mentionFranchise: donnees.get("mentionFranchise"),
      delaiPaiementJours: donnees.get("delaiPaiementJours") || 30,
      conditionsDevis: donnees.get("conditionsDevis"),
      piedDePage: donnees.get("piedDePage"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const avant = await prisma.societe.findUnique({ where: { id: "societe" } });

    const apres = {
      raisonSociale: v.raisonSociale,
      nomCommercial: v.nomCommercial,
      formeJuridique: v.formeJuridique ?? null,
      ninea: v.ninea ?? null,
      rccm: v.rccm ?? null,
      adresse: v.adresse ?? null,
      commune: v.commune ?? null,
      departement: v.departement ?? null,
      region: v.region ?? null,
      pays: v.pays,
      telephone: v.telephone ?? null,
      email: v.email ?? null,
      siteWeb: v.siteWeb ?? null,
      assujettiTva: v.assujettiTva,
      tauxTva: v.tauxTva,
      mentionFranchise: v.mentionFranchise ?? "",
      delaiPaiementJours: v.delaiPaiementJours,
      conditionsDevis: v.conditionsDevis ?? null,
      piedDePage: v.piedDePage ?? null,
    };

    await prisma.societe.upsert({
      where: { id: "societe" },
      create: { id: "societe", ...apres },
      update: apres,
    });

    await tracer({
      action: "PARAMETRAGE",
      entite: "Societe",
      entiteId: "societe",
      session,
      resume: "Mise a jour des paramètres de la société.",
      details: diff(avant as unknown as Record<string, unknown>, apres),
    });

    revalidatePath("/administration/societe");
    revalidatePath("/");
    return { ok: true, message: "Paramètres enregistrés." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Utilisateurs
// ===========================================================================

/** Mot de passe provisoire lisible, a remettre en main propre puis a changer. */
function motDePasseProvisoire(): string {
  return `FlowRun-${genererJetonSession().slice(0, 10)}`;
}

export async function creerUtilisateur(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("utilisateur.creer");
    const analyse = schemaUtilisateur.safeParse({
      email: donnees.get("email"),
      nom: donnees.get("nom"),
      prenom: donnees.get("prenom"),
      telephone: donnees.get("telephone"),
      fonction: donnees.get("fonction"),
      actif: donnees.get("actif") === "on",
      roles: donnees.getAll("roles").map(String),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    if (await prisma.utilisateur.findUnique({ where: { email: v.email } })) {
      return { erreurs: { email: "Un compte existe déjà avec cette adresse." } };
    }

    // Seul un super administrateur peut en creer un autre.
    const rolesCibles = await prisma.role.findMany({ where: { id: { in: v.roles } } });
    if (rolesCibles.some((r) => r.code === "SUPER_ADMIN") && !session.estSuperAdmin) {
      return { erreurs: { roles: "Seul un super administrateur peut attribuer ce rôle." } };
    }

    const provisoire = motDePasseProvisoire();
    const cree = await prisma.utilisateur.create({
      data: {
        email: v.email,
        motDePasseHash: await hacherMotDePasse(provisoire),
        nom: v.nom,
        prenom: v.prenom,
        telephone: v.telephone ?? null,
        fonction: v.fonction ?? null,
        actif: v.actif,
        doitChangerMdp: true,
        roles: { create: v.roles.map((roleId) => ({ roleId })) },
      },
    });

    await tracer({
      action: "CREATION",
      entite: "Utilisateur",
      entiteId: cree.id,
      session,
      resume: `Création du compte ${cree.email} (${rolesCibles.map((r) => r.libelle).join(", ")}).`,
    });

    revalidatePath("/administration/utilisateurs");
    return {
      ok: true,
      motDePasseProvisoire: provisoire,
      message: `Compte créé pour ${v.prenom} ${v.nom}.`,
    };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function modifierUtilisateur(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("utilisateur.modifier");
    const analyse = schemaUtilisateur.safeParse({
      email: donnees.get("email"),
      nom: donnees.get("nom"),
      prenom: donnees.get("prenom"),
      telephone: donnees.get("telephone"),
      fonction: donnees.get("fonction"),
      actif: donnees.get("actif") === "on",
      roles: donnees.getAll("roles").map(String),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const avant = await prisma.utilisateur.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!avant) return { message: "Compte introuvable." };

    const doublon = await prisma.utilisateur.findUnique({ where: { email: v.email } });
    if (doublon && doublon.id !== id) {
      return { erreurs: { email: "Un autre compte utilise déjà cette adresse." } };
    }

    const rolesCibles = await prisma.role.findMany({ where: { id: { in: v.roles } } });
    const etaitSuperAdmin = avant.roles.some((r) => r.role.code === "SUPER_ADMIN");
    const seraSuperAdmin = rolesCibles.some((r) => r.code === "SUPER_ADMIN");

    if (etaitSuperAdmin !== seraSuperAdmin && !session.estSuperAdmin) {
      return { erreurs: { roles: "Seul un super administrateur peut attribuer ou retirer ce rôle." } };
    }

    // Garde-fou : ne jamais se verrouiller hors de l'administration.
    if (etaitSuperAdmin && !seraSuperAdmin) {
      const autres = await prisma.utilisateur.count({
        where: {
          id: { not: id },
          actif: true,
          archiveLe: null,
          roles: { some: { role: { code: "SUPER_ADMIN" } } },
        },
      });
      if (autres === 0) {
        return {
          erreurs: { roles: "Impossible : ce compte est le dernier super administrateur actif." },
        };
      }
    }
    if (avant.actif && !v.actif && etaitSuperAdmin) {
      const autres = await prisma.utilisateur.count({
        where: {
          id: { not: id },
          actif: true,
          archiveLe: null,
          roles: { some: { role: { code: "SUPER_ADMIN" } } },
        },
      });
      if (autres === 0) {
        return { erreurs: { actif: "Impossible : ce compte est le dernier super administrateur actif." } };
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.utilisateur.update({
        where: { id },
        data: {
          email: v.email,
          nom: v.nom,
          prenom: v.prenom,
          telephone: v.telephone ?? null,
          fonction: v.fonction ?? null,
          actif: v.actif,
        },
      });
      await tx.utilisateurRole.deleteMany({ where: { utilisateurId: id } });
      await tx.utilisateurRole.createMany({
        data: v.roles.map((roleId) => ({ utilisateurId: id, roleId })),
      });
      // Un compte desactive perd ses sessions ouvertes immediatement.
      if (!v.actif) {
        await tx.session.updateMany({
          where: { utilisateurId: id, revoqueLe: null },
          data: { revoqueLe: new Date() },
        });
      }
    });

    await tracer({
      action: "MODIFICATION",
      entite: "Utilisateur",
      entiteId: id,
      session,
      resume: `Modification du compte ${v.email} (${rolesCibles.map((r) => r.libelle).join(", ")}).`,
      details: diff(
        {
          email: avant.email, nom: avant.nom, prenom: avant.prenom,
          actif: avant.actif, roles: avant.roles.map((r) => r.role.code).sort().join(","),
        },
        {
          email: v.email, nom: v.nom, prenom: v.prenom,
          actif: v.actif, roles: rolesCibles.map((r) => r.code).sort().join(","),
        },
      ),
    });

    revalidatePath("/administration/utilisateurs");
    revalidatePath(`/administration/utilisateurs/${id}`);
    return { ok: true, message: "Compte mis a jour." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function reinitialiserMotDePasse(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("utilisateur.administrer");
    const utilisateur = await prisma.utilisateur.findUnique({ where: { id } });
    if (!utilisateur) return { message: "Compte introuvable." };

    const provisoire = motDePasseProvisoire();
    const controle = evaluerMotDePasse(provisoire);
    if (!controle.valide) return { message: "Échec de generation du mot de passe provisoire." };

    // Le hachage scrypt prend ~100 ms : on le calcule hors transaction pour ne
    // pas tenir la base ouverte pendant ce temps.
    const empreinte = await hacherMotDePasse(provisoire);

    await prisma.$transaction(async (tx) => {
      await tx.utilisateur.update({
        where: { id },
        data: {
          motDePasseHash: empreinte,
          doitChangerMdp: true,
          echecsConnexion: 0,
          bloqueJusqua: null,
        },
      });
      await tx.session.updateMany({
        where: { utilisateurId: id, revoqueLe: null },
        data: { revoqueLe: new Date() },
      });
    });

    await tracer({
      action: "PARAMETRAGE",
      entite: "Utilisateur",
      entiteId: id,
      session,
      resume: `Reinitialisation du mot de passe de ${utilisateur.email} ; sessions revoquees.`,
    });

    revalidatePath(`/administration/utilisateurs/${id}`);
    return { ok: true, motDePasseProvisoire: provisoire, message: "Mot de passe réinitialisé." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// ===========================================================================
// Roles et permissions
// ===========================================================================

export async function creerRole(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  let identifiant: string;
  try {
    const session = await exigerPermissionAction("role.creer");
    const analyse = schemaRole.safeParse({
      code: donnees.get("code"),
      libelle: donnees.get("libelle"),
      description: donnees.get("description"),
      permissions: donnees.getAll("permissions").map(String),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    if (await prisma.role.findUnique({ where: { code: v.code } })) {
      return { erreurs: { code: "Ce code de rôle existe déjà." } };
    }

    const permissions = await prisma.permission.findMany({ where: { code: { in: v.permissions } } });

    const cree = await prisma.role.create({
      data: {
        code: v.code,
        libelle: v.libelle,
        description: v.description ?? null,
        systeme: false,
        rang: 200,
        permissions: { create: permissions.map((p) => ({ permissionId: p.id })) },
      },
    });

    await tracer({
      action: "CREATION",
      entite: "Role",
      entiteId: cree.id,
      session,
      resume: `Création du rôle ${cree.code} — ${cree.libelle} (${permissions.length} permissions).`,
    });
    identifiant = cree.id;
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/administration/roles");
  redirect(`/administration/rôles/${identifiant}`);
}

export async function enregistrerPermissionsRole(
  id: string,
  _etat: EtatAction,
  donnees: FormData,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("role.administrer");
    const role = await prisma.role.findUnique({
      where: { id },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) return { message: "Rôle introuvable." };

    if (role.code === "SUPER_ADMIN") {
      return {
        message:
          "Le rôle Super administrateur porte toutes les permissions par construction : il n'est pas modifiable.",
      };
    }

    const libelle = String(donnees.get("libelle") ?? role.libelle).trim();
    const description = String(donnees.get("description") ?? "").trim();
    const codes = donnees.getAll("permissions").map(String);
    const permissions = await prisma.permission.findMany({ where: { code: { in: codes } } });

    await prisma.$transaction(async (tx) => {
      await tx.role.update({
        where: { id },
        data: {
          libelle: role.systeme ? role.libelle : libelle || role.libelle,
          description: description || null,
        },
      });
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: id, permissionId: p.id })),
      });
    });

    const avant = role.permissions.map((p) => p.permission.code).sort();
    const apres = permissions.map((p) => p.code).sort();
    const ajoutees = apres.filter((c) => !avant.includes(c));
    const retirees = avant.filter((c) => !apres.includes(c));

    await tracer({
      action: "PARAMETRAGE",
      entite: "Role",
      entiteId: id,
      session,
      resume: `Permissions du rôle ${role.code} mises a jour : ${ajoutees.length} ajoutee(s), ${retirees.length} retiree(s).`,
      details: { ajoutees, retirees },
    });

    revalidatePath("/administration/roles");
    revalidatePath(`/administration/rôles/${id}`);
    return { ok: true, message: "Permissions enregistrees." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

export async function supprimerRole(id: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("role.annuler");
    const role = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { utilisateurs: true } } },
    });
    if (!role) return { message: "Rôle introuvable." };
    if (role.systeme) return { message: "Un rôle système ne peut pas être supprimé." };
    if (role._count.utilisateurs > 0) {
      return {
        message: `Ce rôle est attribue a ${role._count.utilisateurs} compte(s). Retirez-le d'abord.`,
      };
    }

    await prisma.role.delete({ where: { id } });
    await tracer({
      action: "SUPPRESSION",
      entite: "Role",
      entiteId: id,
      session,
      resume: `Suppression du rôle ${role.code} — ${role.libelle}.`,
    });
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
  revalidatePath("/administration/roles");
  redirect("/administration/roles");
}

// ===========================================================================
// Modules
// ===========================================================================

export async function basculerModule(code: string): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("module.administrer");
    const moduleBase = await prisma.module.findUnique({ where: { code } });
    if (!moduleBase) return { message: "Module introuvable." };
    if (moduleBase.noyau) return { message: "Ce module est indispensable au fonctionnement : il reste actif." };

    const activer = !moduleBase.actif;

    if (activer) {
      // Activer impose d'activer d'abord les dependances.
      const requis = listeDepuisTexte(moduleBase.dependances);
      const manquants = await prisma.module.findMany({
        where: { code: { in: requis }, actif: false },
      });
      if (manquants.length > 0) {
        return {
          message: `Activez d'abord : ${manquants.map((m) => m.libelle).join(", ")}.`,
        };
      }
    } else {
      // Desactiver est interdit si un module actif en depend.
      const dependants = await prisma.module.findMany({ where: { actif: true } });
      const bloquants = dependants.filter((m) => listeDepuisTexte(m.dependances).includes(code));
      if (bloquants.length > 0) {
        return {
          message: `Desactivez d'abord : ${bloquants.map((m) => m.libelle).join(", ")}.`,
        };
      }
    }

    await prisma.module.update({ where: { code }, data: { actif: activer } });

    await tracer({
      action: "PARAMETRAGE",
      entite: "Module",
      entiteId: moduleBase.id,
      session,
      resume: `Module ${moduleBase.libelle} ${activer ? "active" : "desactive"}.`,
    });

    revalidatePath("/administration/modules");
    revalidatePath("/", "layout");
    return { ok: true, message: `Module ${activer ? "active" : "desactive"}.` };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

/** Restriction d'un module pour un role donne (le module reste actif ailleurs). */
export async function basculerRestrictionModule(
  moduleId: string,
  roleId: string,
): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("module.administrer");
    const [moduleBase, role] = await Promise.all([
      prisma.module.findUnique({ where: { id: moduleId } }),
      prisma.role.findUnique({ where: { id: roleId } }),
    ]);
    if (!moduleBase || !role) return { message: "Module ou rôle introuvable." };
    if (moduleBase.noyau) return { message: "Le module noyau reste accessible a tous les profils." };
    if (role.code === "SUPER_ADMIN") {
      return { message: "Le super administrateur conserve l'accès a tous les modules actifs." };
    }

    const existante = await prisma.moduleRestriction.findUnique({
      where: { moduleId_roleId: { moduleId, roleId } },
    });

    if (existante) {
      await prisma.moduleRestriction.delete({ where: { id: existante.id } });
    } else {
      await prisma.moduleRestriction.create({ data: { moduleId, roleId } });
    }

    await tracer({
      action: "PARAMETRAGE",
      entite: "Module",
      entiteId: moduleId,
      session,
      resume: existante
        ? `Module ${moduleBase.libelle} de nouveau accessible au rôle ${role.libelle}.`
        : `Module ${moduleBase.libelle} masque pour le rôle ${role.libelle}.`,
    });

    revalidatePath("/administration/modules");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
