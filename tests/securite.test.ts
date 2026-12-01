import { describe, it, expect, afterEach } from "vitest";
import {
  hacherMotDePasse,
  verifierMotDePasse,
  evaluerMotDePasse,
  genererJetonSession,
  empreinteJeton,
  resoudreSecretSession,
} from "@/lib/mdp";

describe("hachage des mots de passe", () => {
  it("accepte le bon mot de passe et refuse les autres", async () => {
    const empreinte = await hacherMotDePasse("Correct-Horse-2026");
    expect(await verifierMotDePasse("Correct-Horse-2026", empreinte)).toBe(true);
    expect(await verifierMotDePasse("correct-horse-2026", empreinte)).toBe(false);
    expect(await verifierMotDePasse("", empreinte)).toBe(false);
  });

  it("produit une empreinte differente a chaque fois (sel aleatoire)", async () => {
    const a = await hacherMotDePasse("Meme-Mot-De-Passe-1");
    const b = await hacherMotDePasse("Meme-Mot-De-Passe-1");
    expect(a).not.toBe(b);
    expect(await verifierMotDePasse("Meme-Mot-De-Passe-1", a)).toBe(true);
    expect(await verifierMotDePasse("Meme-Mot-De-Passe-1", b)).toBe(true);
  });

  it("ne stocke jamais le mot de passe en clair", async () => {
    const empreinte = await hacherMotDePasse("Secret-Visible-99");
    expect(empreinte).not.toContain("Secret-Visible-99");
    expect(empreinte.startsWith("scrypt$")).toBe(true);
  });

  it("refuse une empreinte malformee sans lever d'exception", async () => {
    expect(await verifierMotDePasse("peu importe", "")).toBe(false);
    expect(await verifierMotDePasse("peu importe", "bcrypt$1$2$3$4$5")).toBe(false);
    expect(await verifierMotDePasse("peu importe", "scrypt$pas$des$nombres")).toBe(false);
  });

  it("normalise l'unicode, pour qu'un meme mot de passe saisi autrement passe", async () => {
    // "é" compose (e + accent) et "é" precompose doivent donner le meme resultat.
    const compose = "Café-Teranga-26";
    const precompose = "Café-Teranga-26";
    const empreinte = await hacherMotDePasse(compose);
    expect(await verifierMotDePasse(precompose, empreinte)).toBe(true);
  });
});

describe("robustesse exigee", () => {
  it("refuse les mots de passe trop courts ou trop pauvres", () => {
    expect(evaluerMotDePasse("court").valide).toBe(false);
    expect(evaluerMotDePasse("minusculesseulement").valide).toBe(false);
    expect(evaluerMotDePasse("MINUSCULESETMAJUSCULES").valide).toBe(false);
  });

  it("accepte un mot de passe combinant trois classes de caracteres", () => {
    expect(evaluerMotDePasse("FlowRun2026!").valide).toBe(true);
    expect(evaluerMotDePasse("teranga-DAKAR-99").valide).toBe(true);
  });

  it("refuse un mot de passe demesure (protection contre le deni de service)", () => {
    expect(evaluerMotDePasse("Aa1!".repeat(100)).valide).toBe(false);
  });
});

describe("jetons de session", () => {
  it("genere des jetons uniques et suffisamment longs", () => {
    const jetons = new Set(Array.from({ length: 200 }, () => genererJetonSession()));
    expect(jetons.size).toBe(200);
    for (const j of jetons) expect(j.length).toBeGreaterThanOrEqual(42);
  });

  it("stocke une empreinte, jamais le jeton lui-meme", () => {
    const jeton = genererJetonSession();
    const empreinte = empreinteJeton(jeton);
    expect(empreinte).not.toBe(jeton);
    expect(empreinte).toHaveLength(64);
    // Deterministe : la meme session se retrouve a chaque requete.
    expect(empreinteJeton(jeton)).toBe(empreinte);
  });
});

// AUD-002 — le secret de session est obligatoire hors developpement.
describe("secret de session obligatoire hors developpement", () => {
  const envInitial = { NODE_ENV: process.env.NODE_ENV, secret: process.env.FLOWRUN_SESSION_SECRET };

  function fixerEnv(nodeEnv: string | undefined, secret: string | undefined) {
    if (nodeEnv === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else (process.env as Record<string, string | undefined>).NODE_ENV = nodeEnv;
    if (secret === undefined) delete process.env.FLOWRUN_SESSION_SECRET;
    else process.env.FLOWRUN_SESSION_SECRET = secret;
  }

  afterEach(() => {
    fixerEnv(envInitial.NODE_ENV, envInitial.secret);
  });

  it("refuse de fonctionner en production sans secret", () => {
    fixerEnv("production", undefined);
    expect(() => resoudreSecretSession()).toThrow(/FLOWRUN_SESSION_SECRET/);
    expect(() => empreinteJeton("jeton-x")).toThrow(/FLOWRUN_SESSION_SECRET/);
  });

  it("refuse un secret trop court en production", () => {
    fixerEnv("production", "trop-court");
    expect(() => resoudreSecretSession()).toThrow(/FLOWRUN_SESSION_SECRET/);
  });

  it("accepte un secret robuste en production", () => {
    fixerEnv("production", "secret-production-robuste-0123456789");
    expect(resoudreSecretSession()).toBe("secret-production-robuste-0123456789");
    expect(empreinteJeton("jeton-x")).toHaveLength(64);
  });

  it("tolere l'absence de secret en developpement (repli signale)", () => {
    fixerEnv("development", undefined);
    expect(() => resoudreSecretSession()).not.toThrow();
    expect(resoudreSecretSession()).toBe("");
  });
});
