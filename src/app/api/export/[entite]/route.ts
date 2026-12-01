import { NextResponse } from "next/server";
import { lireSession } from "@/lib/session";
import { peut } from "@/lib/autorisation";
import { tracer } from "@/lib/audit";
import { versCsv, nomFichierExport } from "@/lib/export";
import { descripteurExport } from "@/lib/exports/registre";
import type { ParametresListe } from "@/lib/liste";

/**
 * Export CSV d'une liste. Générique : l'entité pointe sur un descripteur du
 * registre, qui fournit les colonnes et recharge les lignes avec exactement les
 * mêmes filtres que l'écran (paramètres d'URL repris tels quels). Chaque export
 * vérifie la session et la permission, et laisse une trace au journal d'audit.
 */
export async function GET(
  requete: Request,
  { params }: { params: Promise<{ entite: string }> },
) {
  const { entite } = await params;
  const descripteur = descripteurExport(entite);
  if (!descripteur) {
    return NextResponse.json({ erreur: "Export inconnu." }, { status: 404 });
  }

  const session = await lireSession();
  if (!session) {
    return NextResponse.json({ erreur: "Authentification requise." }, { status: 401 });
  }
  if (!peut(session, descripteur.permission)) {
    await tracer({
      action: "ACCES_REFUSE",
      entite: `Export:${entite}`,
      session,
      resume: `Export refusé : permission « ${descripteur.permission} » manquante.`,
    });
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const url = new URL(requete.url);
  const parametres: ParametresListe = Object.fromEntries(url.searchParams.entries());

  const lignes = await descripteur.charger(parametres, session);
  const contenu = versCsv(descripteur.colonnes(session), lignes);

  await tracer({
    action: "EXPORT",
    entite: `Export:${entite}`,
    session,
    resume: `Export CSV « ${descripteur.titre} » (${lignes.length} ligne${lignes.length > 1 ? "s" : ""}).`,
  });

  const nom = nomFichierExport(descripteur.titre, "csv");
  const octets = new TextEncoder().encode(contenu);

  return new NextResponse(octets, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Length": String(octets.byteLength),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nom)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
