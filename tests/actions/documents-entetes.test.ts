import { describe, it, expect, beforeAll, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { UtilisateurSession } from "@/lib/session";
import { preparerHarnais, sessionAvec } from "./_harnais";

/**
 * CA-16 — En-têtes de sécurité sur le fichier servi par /api/documents/[id].
 * On neutralise la lecture disque pour servir un contenu factice et vérifier la
 * CSP « sandbox » + nosniff sur la réponse 200.
 */
const sessionActive = { valeur: null as UtilisateurSession | null };
vi.mock("@/lib/session", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/session")>();
  return { ...reel, lireSession: async () => sessionActive.valeur };
});
vi.mock("@/lib/stockage", async (importActual) => {
  const reel = await importActual<typeof import("@/lib/stockage")>();
  return { ...reel, lireFichier: async () => Buffer.from("%PDF-1.7 contenu factice") };
});

import { GET } from "@/app/api/documents/[id]/route";

const uid = () => randomUUID().slice(0, 8);
beforeAll(preparerHarnais);

describe("en-têtes du fichier servi (CA-16)", () => {
  it("réponse 200 : CSP sandbox + nosniff posés sur le fichier", async () => {
    sessionActive.valeur = sessionAvec(["document.lire"]);
    const doc = await prisma.document.create({
      data: { nom: "Fiche", fichier: `${uid()}.pdf`, typeMime: "application/pdf", tailleOctets: 24, confidentialite: "C1" },
    });

    const reponse = await GET(new Request(`http://local/api/documents/${doc.id}`), {
      params: Promise.resolve({ id: doc.id }),
    });

    expect(reponse.status).toBe(200);
    const csp = reponse.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("sandbox");
    expect(csp).toContain("default-src 'none'");
    expect(reponse.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
