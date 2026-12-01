import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { attribuerNumero } from "@/lib/numerotation";
import { preparerBaseTest, sessionFactice } from "../integration/support";
import type { UtilisateurSession } from "@/lib/session";

/**
 * Utilisateur réel partagé : les sessions des tests portent son id, afin que les
 * traces d'audit (`JournalAudit.utilisateurId`, FK vers `Utilisateur`) soient
 * écrites sans violation de clé étrangère — y compris les refus (CA-05).
 */
let idUtilisateur = "";
export async function preparerHarnais(): Promise<void> {
  await preparerBaseTest();
  if (idUtilisateur) return;
  const u = await prisma.utilisateur.create({
    data: { email: `harnais-${randomUUID().slice(0, 8)}@flownrg.local`, motDePasseHash: "x", nom: "Harnais", prenom: "Test" },
  });
  idUtilisateur = u.id;
}

/**
 * Socle des tests de SERVER ACTIONS réelles (CA-06). Chaque fichier de test
 * déclare lui-même les `vi.mock` (hoistés par fichier) pour neutraliser
 * `next/cache`, `next/navigation` et piloter `lireSession`. Ce module ne fournit
 * que les données et les sessions — pas de mock.
 */

export const TOUS_MODULES = new Set([
  "administration", "referentiels", "documents", "commercial", "achats",
  "finances", "rapports", "projets", "rh", "qhse", "stocks",
]);

/** Session habilitée à `permissions` (modules tous accessibles sauf override). */
export function sessionAvec(permissions: string[], modules = TOUS_MODULES): UtilisateurSession {
  return sessionFactice({ id: idUtilisateur, modules, permissions: new Set(permissions) });
}

/** Session super-administrateur (pour les tests d'exemption, CA-15). */
export function sessionSuperAdmin(): UtilisateurSession {
  return sessionFactice({ id: idUtilisateur, estSuperAdmin: true, modules: TOUS_MODULES });
}

const uid = () => randomUUID().slice(0, 8);

export function formData(obj: Record<string, string | number | undefined>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) f.set(k, String(v));
  return f;
}

export async function creerClientBrut(raison = "Client Actions") {
  return prisma.tiers.create({ data: { code: `CLI-A-${uid()}`, natures: "CLIENT", raisonSociale: raison } });
}
export async function creerFournisseurBrut() {
  return prisma.tiers.create({ data: { code: `FRN-A-${uid()}`, natures: "FOURNISSEUR", raisonSociale: "Fournisseur Actions" } });
}
export async function creerCompteBrut() {
  return prisma.compte.create({ data: { code: `CPT-A-${uid()}`, libelle: "Caisse Actions", type: "CAISSE" } });
}

/** Facture client EMISE de `ttc` F CFA (numéro attribué dans sa transaction). */
export async function creerFactureEmise(ttc: number) {
  const client = await creerClientBrut();
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, "FACTURE");
    return tx.pieceVente.create({
      data: {
        numero, type: "FACTURE", statut: "EMISE", clientId: client.id,
        totalHT: ttc, totalTva: 0, totalTTC: ttc, totalBrutHT: ttc, creeParId: "harnais",
      },
    });
  });
}

/** Facture fournisseur A_PAYER de `ttc` F CFA. */
export async function creerFactureFournisseurAPayer(ttc: number) {
  const fournisseur = await creerFournisseurBrut();
  return prisma.$transaction(async (tx) => {
    const numero = await attribuerNumero(tx, "FACTURE_FOURNISSEUR");
    return tx.pieceAchat.create({
      data: {
        numero, type: "FACTURE_FOURNISSEUR", statut: "A_PAYER", fournisseurId: fournisseur.id,
        totalHT: ttc, totalTva: 0, totalTTC: ttc, creeParId: "harnais",
      },
    });
  });
}
