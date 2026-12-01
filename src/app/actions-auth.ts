"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { schemaConnexion, schemaChangementMotDePasse, erreursDeChamps } from "@/lib/validation";
import { verifierMotDePasse, hacherMotDePasse, evaluerMotDePasse, consommerTempsVerification } from "@/lib/mdp";
import { enregistrerTentativeIp, reinitialiserIp } from "@/lib/anti-bruteforce";
import { ouvrirSession, fermerSession, lireSession } from "@/lib/session";
import { tracer } from "@/lib/audit";

/** IP de l'appelant (en-tête de proxy), pour la limitation anti-force-brute. */
async function adresseIp(): Promise<string> {
  const entetes = await headers();
  return entetes.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue";
}

export type EtatFormulaire = {
  ok?: boolean;
  message?: string;
  erreurs?: Record<string, string>;
};

const MAX_ECHECS = 5;
const DUREE_BLOCAGE_MIN = 15;

/**
 * Connexion. Le message d'erreur reste volontairement identique que l'e-mail
 * existe ou non : on ne renseigne pas un attaquant sur les comptes valides.
 */
export async function connexion(_etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const analyse = schemaConnexion.safeParse({
    email: donnees.get("email"),
    motDePasse: donnees.get("motDePasse"),
  });

  if (!analyse.success) {
    return { erreurs: erreursDeChamps(analyse.error) };
  }

  const { email, motDePasse } = analyse.data;
  const echec = { message: "Identifiants incorrects. Verifiez votre adresse et votre mot de passe." };

  // Limitation par IP (AUD-006) : une même adresse ne peut pas enchaîner les
  // tentatives sur un grand nombre de comptes.
  const ip = await adresseIp();
  const throttle = enregistrerTentativeIp(ip);
  if (!throttle.autorise) {
    await tracer({
      action: "ECHEC_CONNEXION",
      entite: "Utilisateur",
      acteur: email,
      resume: `Trop de tentatives depuis l'adresse ${ip} — temporisation (${throttle.resteSecondes}s).`,
    });
    return { message: "Trop de tentatives depuis votre réseau. Patientez quelques minutes avant de réessayer." };
  }

  const utilisateur = await prisma.utilisateur.findUnique({ where: { email } });

  if (!utilisateur || !utilisateur.actif || utilisateur.archiveLe) {
    // Égalisation du temps de réponse (AUD-006) : on consomme un calcul scrypt
    // équivalent pour ne pas révéler, par le timing, que le compte n'existe pas.
    await consommerTempsVerification(motDePasse);
    await tracer({
      action: "ECHEC_CONNEXION",
      entite: "Utilisateur",
      acteur: email,
      resume: `Tentative de connexion sur un compte inexistant ou desactive : ${email}`,
    });
    return echec;
  }

  if (utilisateur.bloqueJusqua && utilisateur.bloqueJusqua > new Date()) {
    const minutes = Math.ceil((utilisateur.bloqueJusqua.getTime() - Date.now()) / 60000);
    return {
      message: `Compte temporairement bloque après plusieurs échecs. Reessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
    };
  }

  const valide = await verifierMotDePasse(motDePasse, utilisateur.motDePasseHash);

  if (!valide) {
    const echecs = utilisateur.echecsConnexion + 1;
    const doitBloquer = echecs >= MAX_ECHECS;
    await prisma.utilisateur.update({
      where: { id: utilisateur.id },
      data: {
        echecsConnexion: doitBloquer ? 0 : echecs,
        bloqueJusqua: doitBloquer ? new Date(Date.now() + DUREE_BLOCAGE_MIN * 60000) : null,
      },
    });
    await tracer({
      action: "ECHEC_CONNEXION",
      entite: "Utilisateur",
      entiteId: utilisateur.id,
      acteur: email,
      resume: doitBloquer
        ? `Compte bloque ${DUREE_BLOCAGE_MIN} minutes après ${MAX_ECHECS} échecs.`
        : `Mot de passe incorrect (${echecs}/${MAX_ECHECS}).`,
    });
    if (doitBloquer) {
      return {
        message: `Trop de tentatives. Le compte est bloque pendant ${DUREE_BLOCAGE_MIN} minutes.`,
      };
    }
    return echec;
  }

  await prisma.utilisateur.update({
    where: { id: utilisateur.id },
    data: { echecsConnexion: 0, bloqueJusqua: null, derniereConnexion: new Date() },
  });

  // Connexion réussie : on relâche le compteur IP.
  reinitialiserIp(ip);

  await ouvrirSession(utilisateur.id);

  await tracer({
    action: "CONNEXION",
    entite: "Utilisateur",
    entiteId: utilisateur.id,
    acteur: `${utilisateur.prenom} ${utilisateur.nom} <${utilisateur.email}>`,
    resume: "Connexion réussie.",
  });

  redirect("/");
}

export async function deconnexion() {
  const session = await lireSession();
  if (session) {
    await tracer({ action: "DECONNEXION", entite: "Utilisateur", entiteId: session.id, session, resume: "Deconnexion." });
  }
  await fermerSession();
  redirect("/connexion");
}

export async function changerMotDePasse(
  _etat: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const session = await lireSession();
  if (!session) return { message: "Session expiree. Reconnectez-vous." };

  const analyse = schemaChangementMotDePasse.safeParse({
    motDePasseActuel: donnees.get("motDePasseActuel"),
    nouveauMotDePasse: donnees.get("nouveauMotDePasse"),
    confirmation: donnees.get("confirmation"),
  });
  if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };

  const robustesse = evaluerMotDePasse(analyse.data.nouveauMotDePasse);
  if (!robustesse.valide) {
    return { erreurs: { nouveauMotDePasse: robustesse.message! } };
  }

  const utilisateur = await prisma.utilisateur.findUnique({ where: { id: session.id } });
  if (!utilisateur) return { message: "Compte introuvable." };

  const actuelValide = await verifierMotDePasse(analyse.data.motDePasseActuel, utilisateur.motDePasseHash);
  if (!actuelValide) {
    return { erreurs: { motDePasseActuel: "Mot de passe actuel incorrect." } };
  }

  if (await verifierMotDePasse(analyse.data.nouveauMotDePasse, utilisateur.motDePasseHash)) {
    return { erreurs: { nouveauMotDePasse: "Le nouveau mot de passe doit differer de l'actuel." } };
  }

  await prisma.utilisateur.update({
    where: { id: session.id },
    data: {
      motDePasseHash: await hacherMotDePasse(analyse.data.nouveauMotDePasse),
      doitChangerMdp: false,
    },
  });

  // Toutes les autres sessions sont revoquees : un mot de passe change doit
  // fermer les acces ouverts ailleurs.
  await prisma.session.updateMany({
    where: { utilisateurId: session.id, revoqueLe: null },
    data: { revoqueLe: new Date() },
  });

  await tracer({
    action: "MODIFICATION",
    entite: "Utilisateur",
    entiteId: session.id,
    session,
    resume: "Mot de passe modifié ; les autres sessions ont ete revoquees.",
  });

  revalidatePath("/compte");
  redirect("/connexion?motdepasse=change");
}
