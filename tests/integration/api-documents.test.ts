import { describe, it, expect, beforeAll, vi } from "vitest";
import { prisma, preparerBaseTest, sessionFactice, creerCollaborateur } from "./support";
import type { UtilisateurSession } from "@/lib/session";

/**
 * Test NÉGATIF au niveau de l'API (AUD-005, condition d'acceptation n°4) :
 * un appel direct à la route de service de fichiers est refusé quand la
 * session manque, n'a pas la permission, ou n'a pas le droit RH requis pour une
 * pièce de dossier du personnel (AUD-004). Preuve que le contournement de l'UI
 * vers l'API bute sur la garde serveur.
 */

// On neutralise la lecture de session Next (cookies) : le test pilote la session.
let sessionCourante: UtilisateurSession | null = null;
vi.mock("@/lib/session", () => ({
  lireSession: async () => sessionCourante,
}));

// Importé APRÈS le mock (vi.mock est hoisté).
import { GET } from "@/app/api/documents/[id]/route";

const MODULES = new Set(["documents", "rh"]);

// Utilisateur réel : les traces d'audit (ACCES_REFUSE / EXPORT) référencent
// l'id de session ; un id réel évite les violations de clé étrangère sur le
// journal d'audit.
let utilisateurId = "";

async function appeler(id: string) {
  const reponse = await GET(new Request(`http://local/api/documents/${id}`), {
    params: Promise.resolve({ id }),
  });
  return { statut: reponse.status, corps: await reponse.json().catch(() => null) };
}

async function creerDocument(opts: { collaborateurId?: string | null; confidentialite?: string }) {
  return prisma.document.create({
    data: {
      nom: "Pièce test",
      fichier: `${crypto.randomUUID()}.pdf`,
      typeMime: "application/pdf",
      tailleOctets: 1024,
      confidentialite: opts.confidentialite ?? "C1",
      collaborateurId: opts.collaborateurId ?? null,
    },
  });
}

beforeAll(async () => {
  await preparerBaseTest();
  const u = await prisma.utilisateur.create({
    data: {
      email: `api-test-${crypto.randomUUID().slice(0, 8)}@flownrg.local`,
      motDePasseHash: "x", nom: "Test", prenom: "API",
    },
  });
  utilisateurId = u.id;
});

describe("API /api/documents/[id] — gardes serveur", () => {
  it("refuse 401 sans session", async () => {
    sessionCourante = null;
    const doc = await creerDocument({});
    expect((await appeler(doc.id)).statut).toBe(401);
  });

  it("refuse 403 si la session n'a pas la permission document.lire", async () => {
    sessionCourante = sessionFactice({ id: utilisateurId, modules: MODULES, permissions: new Set() });
    const doc = await creerDocument({});
    expect((await appeler(doc.id)).statut).toBe(403);
  });

  it("refuse 403 une pièce de dossier RH sans droit RH (AUD-004)", async () => {
    const collaborateur = await creerCollaborateur();
    sessionCourante = sessionFactice({ id: utilisateurId, modules: MODULES, permissions: new Set(["document.lire"]) });
    const doc = await creerDocument({ collaborateurId: collaborateur.id });
    const r = await appeler(doc.id);
    expect(r.statut).toBe(403);
    expect(String(r.corps?.erreur)).toMatch(/dossier du personnel|RH/i);
  });

  it("refuse 403 un document C3 sans droit d'administration", async () => {
    sessionCourante = sessionFactice({ id: utilisateurId, modules: MODULES, permissions: new Set(["document.lire"]) });
    const doc = await creerDocument({ confidentialite: "C3" });
    expect((await appeler(doc.id)).statut).toBe(403);
  });

  it("laisse passer la garde (410 fichier absent) pour une session habilitée", async () => {
    // document.lire + droit RH : toutes les gardes d'autorisation sont franchies ;
    // seul le fichier manque sur disque → 410, ce qui PROUVE l'accès autorisé.
    const collaborateur = await creerCollaborateur();
    sessionCourante = sessionFactice({
      id: utilisateurId, modules: MODULES, permissions: new Set(["document.lire", "dossier_rh.lire"]),
    });
    const doc = await creerDocument({ collaborateurId: collaborateur.id });
    expect((await appeler(doc.id)).statut).toBe(410);
  });

  it("autorise le super administrateur (410 fichier absent, aucune garde ne bloque)", async () => {
    sessionCourante = sessionFactice({ id: utilisateurId, estSuperAdmin: true, modules: MODULES });
    const doc = await creerDocument({ confidentialite: "C3" });
    expect((await appeler(doc.id)).statut).toBe(410);
  });
});
