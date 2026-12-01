import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";

/**
 * Sauvegarde et restauration de la base SQLite.
 *
 * La sauvegarde utilise `VACUUM INTO`, qui produit une copie coherente meme
 * pendant que l'application ecrit : contrairement a une copie de fichier, elle
 * ne risque pas de capturer un etat intermediaire. Les sauvegardes sont
 * ecrites dans un dossier de Google Drive, qui en assure la replication hors
 * machine.
 *
 * La base de travail vit hors de Drive : un fichier SQLite ouvert et
 * synchronise en continu peut se corrompre.
 */

export function dossierSauvegardes(): string {
  const configure = process.env.FLOWRUN_BACKUP_DIR;
  if (configure && configure.trim()) return configure.trim();
  return path.join(process.cwd(), "sauvegardes");
}

export function cheminBaseCourante(): string {
  const url = process.env.DATABASE_URL ?? "";
  const brut = url.replace(/^file:/, "");
  return path.isAbsolute(brut) ? brut : path.join(process.cwd(), "prisma", brut);
}

export type Sauvegarde = {
  nom: string;
  chemin: string;
  octets: number;
  creeLe: Date;
};

export async function listerSauvegardes(): Promise<Sauvegarde[]> {
  const dossier = dossierSauvegardes();
  try {
    const entrees = await fs.readdir(dossier);
    const fichiers = await Promise.all(
      entrees
        .filter((n) => n.startsWith("flowrun_") && n.endsWith(".db"))
        .map(async (nom) => {
          const chemin = path.join(dossier, nom);
          const info = await fs.stat(chemin);
          return { nom, chemin, octets: info.size, creeLe: info.mtime };
        }),
    );
    return fichiers.sort((a, b) => b.creeLe.getTime() - a.creeLe.getTime());
  } catch {
    return [];
  }
}

function horodatageFichier(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Cree une sauvegarde coherente. Renvoie le chemin produit. */
export async function creerSauvegarde(etiquette?: string): Promise<Sauvegarde> {
  const dossier = dossierSauvegardes();
  await fs.mkdir(dossier, { recursive: true });

  const suffixe = etiquette ? `_${etiquette.replace(/[^a-zA-Z0-9_-]/g, "")}` : "";
  const nom = `flowrun_${horodatageFichier()}${suffixe}.db`;
  const destination = path.join(dossier, nom);

  // VACUUM INTO refuse d'ecraser un fichier existant : c'est la garantie
  // qu'une sauvegarde n'en efface jamais une autre.
  await prisma.$executeRawUnsafe(`VACUUM INTO '${destination.replace(/'/g, "''")}'`);

  const info = await fs.stat(destination);
  return { nom, chemin: destination, octets: info.size, creeLe: info.mtime };
}

/**
 * Restaure une sauvegarde. La base courante est d'abord copiee en
 * `_avant-restauration` : une restauration erronee reste reversible.
 * L'application doit etre redemarree apres l'operation.
 */
export async function restaurerSauvegarde(nomFichier: string): Promise<{ securite: string }> {
  // Empeche toute traversee de chemin : seul un nom de fichier du dossier de
  // sauvegarde est accepte.
  const nom = path.basename(nomFichier);
  if (!nom.startsWith("flowrun_") || !nom.endsWith(".db")) {
    throw new Error("Nom de sauvegarde invalide.");
  }

  const source = path.join(dossierSauvegardes(), nom);
  await fs.access(source);

  const base = cheminBaseCourante();
  const securite = path.join(
    dossierSauvegardes(),
    `flowrun_${horodatageFichier()}_avant-restauration.db`,
  );

  // Copie de securite de l'etat courant, puis bascule.
  await prisma.$executeRawUnsafe(`VACUUM INTO '${securite.replace(/'/g, "''")}'`);
  await prisma.$disconnect();

  await fs.copyFile(source, base);
  // Les journaux WAL de l'ancienne base n'ont plus de sens apres la bascule.
  await Promise.all([
    fs.rm(`${base}-wal`, { force: true }),
    fs.rm(`${base}-shm`, { force: true }),
  ]);

  return { securite };
}

export function formatOctets(octets: number): string {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}
