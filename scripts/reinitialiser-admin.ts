/**
 * Réinitialise le mot de passe du compte administrateur sur sa valeur d'origine
 * (seed). Usage : `npm run admin:reset`.
 *
 * Autonome (pas d'import depuis src/ marqué "server-only") : reproduit le format
 * de hachage de `src/lib/mdp.ts` (scrypt$N$r$p$sel_b64$cle_b64, NFKC, clé 64o).
 * Ne touche QUE le compte admin (mot de passe + déblocage), aucune autre donnée.
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  mdp: string, sel: Buffer, longueur: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const N = 32768, R = 8, P = 1, LONGUEUR_CLE = 64, MAXMEM = 128 * N * R * 2;

async function hacher(mdp: string): Promise<string> {
  const sel = randomBytes(16);
  const cle = await scrypt(mdp.normalize("NFKC"), sel, LONGUEUR_CLE, { N, r: R, p: P, maxmem: MAXMEM });
  return ["scrypt", N, R, P, sel.toString("base64"), cle.toString("base64")].join("$");
}

const EMAIL = process.env.FLOWRUN_ADMIN_EMAIL ?? "admin@flownrg.sn";
const MDP = process.env.FLOWRUN_ADMIN_PASSWORD ?? "FlowRun-2026!Admin";

const prisma = new PrismaClient();

async function principal() {
  const existant = await prisma.utilisateur.findUnique({ where: { email: EMAIL } });
  if (!existant) {
    console.error(`Compte administrateur introuvable : ${EMAIL}`);
    process.exit(1);
  }
  await prisma.utilisateur.update({
    where: { email: EMAIL },
    data: {
      motDePasseHash: await hacher(MDP),
      doitChangerMdp: false, // l'utilisateur se connecte directement avec ce mot de passe
      echecsConnexion: 0,
      bloqueJusqua: null,
      actif: true,
    },
  });
  console.log(`✔ Mot de passe réinitialisé pour ${EMAIL}`);
  console.log(`  Identifiant : ${EMAIL}`);
  console.log(`  Mot de passe : ${MDP}`);
}

principal()
  .catch((e) => { console.error("Échec :", e); process.exit(1); })
  .finally(() => prisma.$disconnect());
