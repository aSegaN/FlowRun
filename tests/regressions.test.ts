import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { signatureCompatible } from "@/lib/stockage";

const racine = fileURLToPath(new URL("..", import.meta.url));

describe("CA-11 — lien de recherche équipement valide", () => {
  it("la route de recherche pointe vers /equipements/ (sans accent, route réelle)", () => {
    const src = readFileSync(`${racine}src/app/api/recherche/route.ts`, "utf8");
    expect(src).toContain("/equipements/");
    expect(src).not.toContain("/équipements/");
  });
});

describe("CA-17 — signature HEIC renforcée (marque de format, pas seulement ftyp)", () => {
  const ftyp = (marque: string) =>
    Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftyp"), Buffer.from(marque), Buffer.from("extra")]);

  it("accepte un vrai HEIC (marque heic/mif1)", () => {
    expect(signatureCompatible("heic", ftyp("heic"))).toBe(true);
    expect(signatureCompatible("heic", ftyp("mif1"))).toBe(true);
  });

  it("refuse un MP4/MOV renommé en .heic (marque isom/qt )", () => {
    expect(signatureCompatible("heic", ftyp("isom"))).toBe(false);
    expect(signatureCompatible("heic", ftyp("qt  "))).toBe(false);
    expect(signatureCompatible("heic", Buffer.from("pas du tout une image"))).toBe(false);
  });
});
