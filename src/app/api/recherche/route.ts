import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { lireSession } from "@/lib/session";
import { peut } from "@/lib/autorisation";

/**
 * Recherche transverse. Chaque famille n'est interrogee que si la session
 * porte la permission de lecture correspondante ET que son module est
 * accessible : la suggestion ne fuit jamais une donnee qu'on ne peut ouvrir.
 */
export async function GET(requete: Request) {
  const session = await lireSession();
  if (!session) return NextResponse.json({ resultats: [] }, { status: 401 });

  const url = new URL(requete.url);
  const terme = (url.searchParams.get("q") ?? "").trim();
  if (terme.length < 2) return NextResponse.json({ resultats: [] });

  const contient = { contains: terme };
  const limite = 5;

  type Resultat = {
    id: string;
    type: string;
    typeLibelle: string;
    titre: string;
    sousTitre: string | null;
    href: string;
  };
  const resultats: Resultat[] = [];

  const taches: Promise<void>[] = [];

  if (peut(session, "tiers.lire")) {
    taches.push(
      prisma.tiers
        .findMany({
          where: {
            archiveLe: null,
            OR: [{ raisonSociale: contient }, { code: contient }, { sigle: contient }, { ninea: contient }],
          },
          take: limite,
          orderBy: { raisonSociale: "asc" },
        })
        .then((lignes) => {
          for (const t of lignes) {
            resultats.push({
              id: t.id,
              type: "tiers",
              typeLibelle: "Tiers",
              titre: t.raisonSociale,
              sousTitre: `${t.code} · ${t.natures.split(",").join(", ")}`,
              href: `/tiers/${t.id}`,
            });
          }
        }),
    );
  }

  if (peut(session, "site.lire")) {
    taches.push(
      prisma.site
        .findMany({
          where: { archiveLe: null, OR: [{ nom: contient }, { code: contient }, { ville: contient }] },
          take: limite,
          orderBy: { nom: "asc" },
        })
        .then((lignes) => {
          for (const s of lignes) {
            resultats.push({
              id: s.id,
              type: "site",
              typeLibelle: "Site",
              titre: s.nom,
              sousTitre: [s.code, s.ville].filter(Boolean).join(" · "),
              href: `/sites/${s.id}`,
            });
          }
        }),
    );
  }

  if (peut(session, "projet.lire")) {
    taches.push(
      prisma.projet
        .findMany({
          where: { archiveLe: null, OR: [{ nom: contient }, { code: contient }] },
          take: limite,
          orderBy: { creeLe: "desc" },
        })
        .then((lignes) => {
          for (const p of lignes) {
            resultats.push({
              id: p.id,
              type: "projet",
              typeLibelle: "Projet",
              titre: p.nom,
              sousTitre: `${p.code} · ${p.statut.replace(/_/g, " ").toLowerCase()}`,
              href: `/projets/${p.id}`,
            });
          }
        }),
    );
  }

  if (peut(session, "prestation.lire")) {
    taches.push(
      prisma.prestation
        .findMany({
          where: { archiveLe: null, OR: [{ libelle: contient }, { code: contient }] },
          take: limite,
          orderBy: { libelle: "asc" },
        })
        .then((lignes) => {
          for (const p of lignes) {
            resultats.push({
              id: p.id,
              type: "prestation",
              typeLibelle: "Prestation",
              titre: p.libelle,
              sousTitre: p.code,
              href: `/prestations/${p.id}`,
            });
          }
        }),
    );
  }

  if (peut(session, "equipement.lire")) {
    taches.push(
      prisma.equipement
        .findMany({
          where: {
            archiveLe: null,
            OR: [{ libelle: contient }, { code: contient }, { immatriculation: contient }, { numeroSerie: contient }],
          },
          take: limite,
          orderBy: { libelle: "asc" },
        })
        .then((lignes) => {
          for (const e of lignes) {
            resultats.push({
              id: e.id,
              type: "equipement",
              typeLibelle: "Equipement",
              titre: e.libelle,
              sousTitre: [e.code, e.immatriculation].filter(Boolean).join(" · "),
              href: `/equipements/${e.id}`,
            });
          }
        }),
    );
  }

  if (peut(session, "collaborateur.lire")) {
    taches.push(
      prisma.collaborateur
        .findMany({
          where: { archiveLe: null, OR: [{ nom: contient }, { prenom: contient }, { matricule: contient }] },
          take: limite,
          orderBy: { nom: "asc" },
        })
        .then((lignes) => {
          for (const c of lignes) {
            resultats.push({
              id: c.id,
              type: "collaborateur",
              typeLibelle: "Collaborateur",
              titre: `${c.prenom} ${c.nom}`,
              sousTitre: [c.matricule, c.fonction].filter(Boolean).join(" · "),
              href: `/collaborateurs/${c.id}`,
            });
          }
        }),
    );
  }

  await Promise.all(taches);

  return NextResponse.json({ resultats: resultats.slice(0, 18) });
}
