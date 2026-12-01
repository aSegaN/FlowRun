import { describe, it, expect, beforeEach } from "vitest";
import {
  enregistrerTentativeIp, reinitialiserIp, _reinitialiserRegistre,
  MAX_TENTATIVES_IP, FENETRE_MS,
} from "@/lib/anti-bruteforce";
import { signatureCompatible } from "@/lib/stockage";
import { consommerTempsVerification } from "@/lib/mdp";

describe("limitation anti-force-brute par IP (AUD-006)", () => {
  beforeEach(() => _reinitialiserRegistre());

  it("autorise jusqu'au plafond puis bloque", () => {
    const ip = "203.0.113.5";
    for (let i = 0; i < MAX_TENTATIVES_IP; i++) {
      expect(enregistrerTentativeIp(ip).autorise).toBe(true);
    }
    const bloque = enregistrerTentativeIp(ip);
    expect(bloque.autorise).toBe(false);
    expect(bloque.resteSecondes).toBeGreaterThan(0);
  });

  it("isole les adresses IP entre elles", () => {
    for (let i = 0; i <= MAX_TENTATIVES_IP; i++) enregistrerTentativeIp("10.0.0.1");
    expect(enregistrerTentativeIp("10.0.0.1").autorise).toBe(false);
    expect(enregistrerTentativeIp("10.0.0.2").autorise).toBe(true);
  });

  it("oublie les tentatives au-delà de la fenêtre glissante", () => {
    const ip = "198.51.100.9";
    const t0 = 1_000_000;
    for (let i = 0; i <= MAX_TENTATIVES_IP; i++) enregistrerTentativeIp(ip, t0);
    expect(enregistrerTentativeIp(ip, t0).autorise).toBe(false);
    // Bien après la fenêtre : le compteur est purgé.
    expect(enregistrerTentativeIp(ip, t0 + FENETRE_MS + 1).autorise).toBe(true);
  });

  it("réinitialise une IP après une connexion réussie", () => {
    const ip = "192.0.2.7";
    for (let i = 0; i <= MAX_TENTATIVES_IP; i++) enregistrerTentativeIp(ip);
    expect(enregistrerTentativeIp(ip).autorise).toBe(false);
    reinitialiserIp(ip);
    expect(enregistrerTentativeIp(ip).autorise).toBe(true);
  });
});

describe("validation du contenu par magic bytes (AUD-011)", () => {
  const pdf = Buffer.from("%PDF-1.7\n...");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
  const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14]);
  const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  const texte = Buffer.from("n'importe quoi");

  it("accepte un contenu conforme à l'extension", () => {
    expect(signatureCompatible("pdf", pdf)).toBe(true);
    expect(signatureCompatible("png", png)).toBe(true);
    expect(signatureCompatible("jpg", jpg)).toBe(true);
    expect(signatureCompatible("docx", zip)).toBe(true);
    expect(signatureCompatible("xlsx", zip)).toBe(true);
    expect(signatureCompatible("doc", ole)).toBe(true);
  });

  it("refuse un contenu qui trahit son extension", () => {
    expect(signatureCompatible("pdf", texte)).toBe(false);
    expect(signatureCompatible("png", pdf)).toBe(false);
    expect(signatureCompatible("docx", pdf)).toBe(false);
  });

  it("laisse passer les formats textuels sans signature fiable", () => {
    expect(signatureCompatible("csv", texte)).toBe(true);
    expect(signatureCompatible("txt", texte)).toBe(true);
  });
});

describe("égalisation du temps de vérification (AUD-006)", () => {
  it("consomme un calcul scrypt sans jamais échouer, quelle que soit l'entrée", async () => {
    await expect(consommerTempsVerification("mdp-quelconque")).resolves.toBeUndefined();
    await expect(consommerTempsVerification("")).resolves.toBeUndefined();
  });
});
