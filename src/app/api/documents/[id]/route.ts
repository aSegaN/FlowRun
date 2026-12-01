import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { lireSession } from "@/lib/session";
import { peut, peutLireDossierRh } from "@/lib/autorisation";
import { lireFichier } from "@/lib/stockage";
import { tracer } from "@/lib/audit";

/**
 * Service des pieces jointes. Les fichiers ne sont jamais exposes en statique :
 * chaque lecture verifie la session, la permission et le niveau de
 * confidentialite, et les acces aux documents sensibles sont traces.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await lireSession();
  if (!session) {
    return NextResponse.json({ erreur: "Authentification requise." }, { status: 401 });
  }
  if (!peut(session, "document.lire")) {
    return NextResponse.json({ erreur: "Accès refuse." }, { status: 403 });
  }

  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) {
    return NextResponse.json({ erreur: "Document introuvable." }, { status: 404 });
  }

  // Pieces du dossier d'employe (rattachees a un collaborateur) : scoping objet.
  // `document.lire` est large ; une piece RH (contrat, CNI…) exige en plus le
  // droit RH dedie, afin qu'un profil sans habilitation RH ne puisse pas la lire.
  if (document.collaborateurId && !peutLireDossierRh(session)) {
    await tracer({
      action: "ACCES_REFUSE",
      entite: "Document",
      entiteId: id,
      session,
      resume: `Accès refuse a une piece du dossier RH « ${document.nom} » (droit RH requis).`,
    });
    return NextResponse.json(
      { erreur: "Cette piece releve d'un dossier du personnel. Votre profil ne permet pas de l'ouvrir." },
      { status: 403 },
    );
  }

  // C3 (secret) : reserve aux profils habilites a administrer la GED.
  if (document.confidentialite === "C3" && !peut(session, "document.administrer") && !session.estSuperAdmin) {
    await tracer({
      action: "ACCES_REFUSE",
      entite: "Document",
      entiteId: id,
      session,
      resume: `Accès refuse au document C3 « ${document.nom} ».`,
    });
    return NextResponse.json(
      { erreur: "Ce document est classe C3 (secret). Votre profil ne permet pas de l'ouvrir." },
      { status: 403 },
    );
  }

  let contenu: Buffer;
  try {
    contenu = await lireFichier(document.fichier);
  } catch {
    return NextResponse.json(
      { erreur: "Le fichier est introuvable sur le disque. Retelerversez-le." },
      { status: 410 },
    );
  }

  // Les documents confidentiels laissent une trace de consultation.
  if (document.confidentialite === "C2" || document.confidentialite === "C3") {
    await tracer({
      action: "EXPORT",
      entite: "Document",
      entiteId: id,
      session,
      resume: `Consultation du document ${document.confidentialite} « ${document.nom} ».`,
    });
  }

  const extension = document.fichier.split(".").pop() ?? "bin";
  const nomTelechargement = `${document.nom.replace(/[^\p{L}\p{N} ._-]/gu, "_")}.${extension}`;

  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": document.typeMime,
      "Content-Length": String(contenu.byteLength),
      // inline pour les PDF et images (previsualisation), attachment sinon.
      "Content-Disposition": `${
        document.typeMime.startsWith("image/") || document.typeMime === "application/pdf"
          ? "inline"
          : "attachment"
      }; filename*=UTF-8''${encodeURIComponent(nomTelechargement)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // CA-16 : la CSP globale (middleware) ne couvre pas /api. On verrouille donc
      // ici la réponse qui sert un fichier téléversé : bac à sable + aucune source
      // active, pour qu'un PDF/HTML piégé ne puisse exécuter aucun script.
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; object-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
