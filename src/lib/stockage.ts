import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Stockage des pieces jointes.
 *
 * Les fichiers sont ecrits hors du dossier public : ils ne sont jamais servis
 * directement par le serveur de fichiers. Toute lecture passe par
 * /api/documents/[id], qui verifie la permission et le niveau de
 * confidentialite. Le nom sur disque est un UUID : le nom d'origine, qui peut
 * contenir n'importe quoi, ne touche jamais le systeme de fichiers.
 */

export const TAILLE_MAX_OCTETS = 8 * 1024 * 1024; // 8 Mo

/** Types acceptes, par extension et type MIME associe. */
export const TYPES_ACCEPTES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  heic: "image/heic",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  txt: "text/plain",
  zip: "application/zip",
};

/**
 * Validation du contenu par « magic bytes » (AUD-011) : on refuse qu'un fichier
 * trahisse son extension (ex. un exécutable renommé en `.pdf`). On ne valide
 * que les formats à signature fiable ; les formats textuels (`csv`, `txt`), qui
 * n'ont pas de signature, sont acceptés tels quels (l'extension a déjà été
 * contrôlée et le service force `Content-Disposition: attachment`).
 */
function commencePar(octets: Buffer, signature: number[], decalage = 0): boolean {
  if (octets.length < decalage + signature.length) return false;
  return signature.every((b, i) => octets[decalage + i] === b);
}

export function signatureCompatible(extension: string, octets: Buffer): boolean {
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  switch (extension) {
    case "pdf":
      return commencePar(octets, ascii("%PDF"));
    case "png":
      return commencePar(octets, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpg":
    case "jpeg":
      return commencePar(octets, [0xff, 0xd8, 0xff]);
    case "webp":
      return commencePar(octets, ascii("RIFF")) && commencePar(octets, ascii("WEBP"), 8);
    case "heic": {
      // CA-17 : `ftyp` est partagé avec MP4/MOV. On exige en plus une marque de
      // format HEIF à l'offset 8 (un .mp4/.mov renommé porte isom/mp4x/qt…).
      if (!commencePar(octets, ascii("ftyp"), 4)) return false;
      if (octets.length < 12) return false;
      const marque = octets.toString("latin1", 8, 12);
      const marquesHeif = ["heic", "heix", "hevc", "heim", "heis", "hevm", "hevs", "mif1", "msf1", "heif"];
      return marquesHeif.includes(marque);
    }
    case "zip":
    case "docx":
    case "xlsx":
      // Conteneurs ZIP (OOXML inclus) : PK\x03\x04 (ou variantes vide/spanned).
      return (
        commencePar(octets, [0x50, 0x4b, 0x03, 0x04]) ||
        commencePar(octets, [0x50, 0x4b, 0x05, 0x06]) ||
        commencePar(octets, [0x50, 0x4b, 0x07, 0x08])
      );
    case "doc":
    case "xls":
      // Conteneur OLE2 (Office binaire historique).
      return commencePar(octets, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    default:
      // Formats sans signature fiable (csv, txt) : acceptés.
      return true;
  }
}

export function dossierDocuments(): string {
  const configure = process.env.FLOWRUN_DOCUMENTS_DIR;
  if (configure && configure.trim()) return configure.trim();
  return path.join(process.cwd(), "donnees", "documents");
}

export type FichierEnregistre = {
  fichier: string;
  typeMime: string;
  tailleOctets: number;
};

export async function enregistrerFichier(fichier: File): Promise<FichierEnregistre> {
  if (fichier.size === 0) throw new Error("Le fichier est vide.");
  if (fichier.size > TAILLE_MAX_OCTETS) {
    throw new Error(`Fichier trop volumineux (maximum ${TAILLE_MAX_OCTETS / 1024 / 1024} Mo).`);
  }

  const extension = (fichier.name.split(".").pop() ?? "").toLowerCase();
  const typeAttendu = TYPES_ACCEPTES[extension];
  if (!typeAttendu) {
    throw new Error(
      `Extension « ${extension || "inconnue"} » non acceptee. Formats admis : ${Object.keys(TYPES_ACCEPTES).join(", ")}.`,
    );
  }

  const dossier = dossierDocuments();
  await fs.mkdir(dossier, { recursive: true });

  const octets = Buffer.from(await fichier.arrayBuffer());

  // Le contenu doit correspondre à l'extension déclarée (AUD-011).
  if (!signatureCompatible(extension, octets)) {
    throw new Error(
      `Le contenu du fichier ne correspond pas à l'extension « ${extension} ». Fichier refusé.`,
    );
  }

  const nomDisque = `${randomUUID()}.${extension}`;
  await fs.writeFile(path.join(dossier, nomDisque), octets);

  return {
    fichier: nomDisque,
    // On retient le type deduit de l'extension, pas celui annonce par le
    // navigateur : ce dernier est fourni par le client, donc non fiable.
    typeMime: typeAttendu,
    tailleOctets: octets.byteLength,
  };
}

export async function lireFichier(nomDisque: string): Promise<Buffer> {
  // Seul un nom de fichier simple est accepte : pas de traversee de chemin.
  const nom = path.basename(nomDisque);
  if (nom !== nomDisque) throw new Error("Nom de fichier invalide.");
  return fs.readFile(path.join(dossierDocuments(), nom));
}

export async function supprimerFichier(nomDisque: string): Promise<void> {
  const nom = path.basename(nomDisque);
  if (nom !== nomDisque) return;
  await fs.rm(path.join(dossierDocuments(), nom), { force: true });
}

export function formatOctets(octets: number): string {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}
