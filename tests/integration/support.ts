import { randomUUID } from "node:crypto";
import { prisma, configurerSqlite } from "@/lib/prisma";
import type { UtilisateurSession } from "@/lib/session";

/**
 * Socle des tests d'integration : client Prisma de l'application pointe sur la
 * base de test isolee (via DATABASE_URL injecte par vitest.config), fabriques
 * de donnees minimales et session factice.
 *
 * Les tests COMMETTENT reellement dans la base jetable (pas de transaction
 * annulee) : c'est ce qui permet d'exercer les chaines de bout en bout et de
 * tester la concurrence. Chaque test utilise ses propres entites (identifiants
 * aleatoires) pour rester independant des autres.
 */
export { prisma };

let prepare = false;
/** A appeler dans un beforeAll : applique WAL + busy_timeout (AUD-007). */
export async function preparerBaseTest(): Promise<void> {
  if (prepare) return;
  await configurerSqlite(prisma);
  prepare = true;
}

const uid = () => randomUUID().slice(0, 8);

export async function creerClient(raison = "Client Test") {
  return prisma.tiers.create({
    data: { code: `CLI-${uid()}`, natures: "CLIENT", raisonSociale: raison },
  });
}

export async function creerFournisseur(raison = "Fournisseur Test") {
  return prisma.tiers.create({
    data: { code: `FRN-${uid()}`, natures: "FOURNISSEUR", raisonSociale: raison },
  });
}

export async function creerCompte() {
  return prisma.compte.create({
    data: { code: `CPT-${uid()}`, libelle: "Caisse Test", type: "CAISSE" },
  });
}

export async function creerProjet(nom = "Projet Test") {
  return prisma.projet.create({
    data: { code: `PRJ-${uid()}`, nom, statut: "EN_COURS" },
  });
}

export async function creerCollaborateur() {
  return prisma.collaborateur.create({
    data: { matricule: `COL-${uid()}`, nom: "Diop", prenom: "Awa", salaire: 300000 },
  });
}

/** Session factice pour tester les gardes des routes/API sans Next.js. */
export function sessionFactice(partiel: Partial<UtilisateurSession> = {}): UtilisateurSession {
  return {
    id: partiel.id ?? `usr-${uid()}`,
    email: partiel.email ?? "test@flownrg.local",
    nom: partiel.nom ?? "Test",
    prenom: partiel.prenom ?? "Utilisateur",
    fonction: partiel.fonction ?? null,
    roles: partiel.roles ?? [],
    permissions: partiel.permissions ?? new Set<string>(),
    modules: partiel.modules ?? new Set<string>(),
    estSuperAdmin: partiel.estSuperAdmin ?? false,
  };
}
