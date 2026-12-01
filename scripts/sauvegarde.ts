/**
 * Sauvegarde de la base en ligne de commande : `npm run sauvegarde`.
 *
 * Autonome (pas d'import depuis src/, qui est marque "server-only"), afin de
 * pouvoir etre planifie par cron ou lance application arretee.
 */
import { PrismaClient } from "@prisma/client";
import { promises as fs } from "node:fs";
import path from "node:path";

function horodatage(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

async function principal() {
  const dossier =
    process.env.FLOWRUN_BACKUP_DIR?.trim() || path.join(process.cwd(), "sauvegardes");
  await fs.mkdir(dossier, { recursive: true });

  const etiquette = process.argv[2]?.replace(/[^a-zA-Z0-9_-]/g, "");
  const nom = `flowrun_${horodatage()}${etiquette ? `_${etiquette}` : ""}.db`;
  const destination = path.join(dossier, nom);

  const prisma = new PrismaClient();
  try {
    // VACUUM INTO produit une copie coherente sans arreter l'application.
    await prisma.$executeRawUnsafe(`VACUUM INTO '${destination.replace(/'/g, "''")}'`);
    const info = await fs.stat(destination);
    console.log(`Sauvegarde creee : ${destination} (${Math.round(info.size / 1024)} Ko)`);
  } finally {
    await prisma.$disconnect();
  }

  // Retention : conserve les 30 sauvegardes les plus recentes.
  const entrees = await fs.readdir(dossier);
  const fichiers = await Promise.all(
    entrees
      .filter((n) => n.startsWith("flowrun_") && n.endsWith(".db"))
      .map(async (n) => {
        const chemin = path.join(dossier, n);
        return { chemin, mtime: (await fs.stat(chemin)).mtimeMs };
      }),
  );
  const aSupprimer = fichiers.sort((a, b) => b.mtime - a.mtime).slice(30);
  for (const f of aSupprimer) {
    await fs.rm(f.chemin, { force: true });
    console.log(`Ancienne sauvegarde supprimee : ${path.basename(f.chemin)}`);
  }
}

principal().catch((e) => {
  console.error("Echec de la sauvegarde :", e);
  process.exit(1);
});
