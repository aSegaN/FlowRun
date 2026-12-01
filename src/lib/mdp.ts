import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  mdp: string | Buffer,
  sel: string | Buffer,
  longueur: number,
  options?: { N?: number; r?: number; p?: number; maxmem?: number },
) => Promise<Buffer>;

// Parametres scrypt : N=2^15 tient ~100 ms sur une machine de bureau, ce qui
// rend l'attaque par dictionnaire couteuse sans degrader la connexion.
const N = 32768;
const R = 8;
const P = 1;
const LONGUEUR_CLE = 64;
const MAXMEM = 128 * N * R * 2;

/** Format stocke : scrypt$N$r$p$sel_b64$cle_b64 */
export async function hacherMotDePasse(mdp: string): Promise<string> {
  const sel = randomBytes(16);
  const cle = await scrypt(mdp.normalize("NFKC"), sel, LONGUEUR_CLE, { N, r: R, p: P, maxmem: MAXMEM });
  return ["scrypt", N, R, P, sel.toString("base64"), cle.toString("base64")].join("$");
}

export async function verifierMotDePasse(mdp: string, stocke: string): Promise<boolean> {
  try {
    const parties = stocke.split("$");
    if (parties.length !== 6 || parties[0] !== "scrypt") return false;
    const n = Number(parties[1]);
    const r = Number(parties[2]);
    const p = Number(parties[3]);
    const sel = Buffer.from(parties[4]!, "base64");
    const attendu = Buffer.from(parties[5]!, "base64");
    const calcule = await scrypt(mdp.normalize("NFKC"), sel, attendu.length, {
      N: n,
      r,
      p,
      maxmem: 128 * n * r * 2,
    });
    return calcule.length === attendu.length && timingSafeEqual(calcule, attendu);
  } catch {
    return false;
  }
}

/**
 * Anti-énumération par le temps (AUD-006). Quand le compte n'existe pas (ou est
 * désactivé), on ne doit pas répondre plus vite que pour un compte réel, sinon
 * la durée de réponse révèle l'existence du compte. On consomme donc un calcul
 * scrypt équivalent contre une empreinte leurre, calculée une seule fois.
 */
let empreinteLeurre: string | null = null;
export async function consommerTempsVerification(motDePasse: string): Promise<void> {
  if (!empreinteLeurre) {
    empreinteLeurre = await hacherMotDePasse("leurre-timing-constant-flownrg");
  }
  await verifierMotDePasse(motDePasse, empreinteLeurre);
}

/** Jeton de session opaque (256 bits) remis au navigateur. */
export function genererJetonSession(): string {
  return randomBytes(32).toString("base64url");
}

const LONGUEUR_MIN_SECRET = 16;
let avertissementSecretEmis = false;

/**
 * Resout le secret de session (« pepper »). Hors developpement/test, le secret
 * est OBLIGATOIRE : son absence (ou sa faiblesse) fait echouer l'operation,
 * donc la connexion, plutot que de retomber silencieusement sur un SHA-256 nu.
 * En developpement, un repli vide est tolere mais signale une fois.
 */
export function resoudreSecretSession(): string {
  const secret = process.env.FLOWRUN_SESSION_SECRET ?? "";
  const dev = process.env.NODE_ENV !== "production";
  if (secret.length >= LONGUEUR_MIN_SECRET) return secret;

  if (!dev) {
    throw new Error(
      "FLOWRUN_SESSION_SECRET est obligatoire hors developpement : definissez un secret " +
        `d'au moins ${LONGUEUR_MIN_SECRET} caracteres avant de demarrer l'application.`,
    );
  }
  if (!avertissementSecretEmis) {
    avertissementSecretEmis = true;
    console.warn(
      "[FlowNRG] FLOWRUN_SESSION_SECRET absent ou trop court : repli de developpement " +
        "uniquement. Definissez un secret robuste pour tout usage non local.",
    );
  }
  return secret;
}

/** Seule l'empreinte du jeton est stockee : une fuite de base ne donne pas de session. */
export function empreinteJeton(jeton: string): string {
  const secret = resoudreSecretSession();
  return createHash("sha256").update(`${secret}:${jeton}`).digest("hex");
}

/** Controle de robustesse minimal, aligne sur les recommandations courantes. */
export function evaluerMotDePasse(mdp: string): { valide: boolean; message?: string } {
  if (mdp.length < 10) {
    return { valide: false, message: "Le mot de passe doit comporter au moins 10 caracteres." };
  }
  if (mdp.length > 200) {
    return { valide: false, message: "Le mot de passe est trop long (200 caracteres maximum)." };
  }
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((re) => re.test(mdp)).length;
  if (classes < 3) {
    return {
      valide: false,
      message:
        "Le mot de passe doit combiner au moins trois types de caracteres : minuscules, majuscules, chiffres, symboles.",
    };
  }
  return { valide: true };
}
