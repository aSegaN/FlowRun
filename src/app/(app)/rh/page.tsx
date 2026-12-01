import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerModule, peut } from "@/lib/autorisation";
import { lireSession } from "@/lib/session";
import { etatHabilitation, LIBELLE_TYPE_HABILITATION } from "@/lib/rh";
import { formatDate } from "@/lib/utils";
import { EnTetePage } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur } from "@/components/ui/tuile";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { OngletsRh } from "./onglets";

export const metadata: Metadata = { title: "Ressources humaines" };
export const dynamic = "force-dynamic";

export default async function PageRh() {
  await exigerModule("rh");
  const session = await lireSession();
  if (!session) return null;

  const dansSoixanteJours = new Date(Date.now() + 60 * 86400000);

  const [effectif, absencesAApprouver, tempsDuMois, habilitations] = await Promise.all([
    prisma.collaborateur.count({ where: { archiveLe: null, actif: true } }),
    peut(session, "absence.lire") ? prisma.absence.count({ where: { statut: "DEMANDEE" } }) : Promise.resolve(0),
    peut(session, "feuille_temps.lire")
      ? prisma.feuilleTemps.aggregate({ where: { date: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } }, _sum: { duree: true } })
      : Promise.resolve({ _sum: { duree: 0 } }),
    prisma.habilitation.findMany({
      where: { dateExpiration: { not: null, lte: dansSoixanteJours } },
      orderBy: { dateExpiration: "asc" },
      include: { collaborateur: { select: { id: true, nom: true, prenom: true } } },
      take: 12,
    }),
  ]);

  return (
    <>
      <EnTetePage titre="Ressources humaines" description="Effectif, absences, temps et conformité des habilitations." fil={[{ libelle: "RH" }]} />
      <OngletsRh actif="apercu" session={session} />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Effectif actif" valeur={effectif} icone="Users" href="/collaborateurs" />
        {peut(session, "absence.lire") && (
          <TuileIndicateur libelle="Absences à approuver" valeur={absencesAApprouver} icone="CalendarClock" ton={absencesAApprouver > 0 ? "attention" : "neutre"} href="/rh/absences?statut=DEMANDEE" />
        )}
        {peut(session, "feuille_temps.lire") && (
          <TuileIndicateur libelle="Temps saisi ce mois" valeur={Number(tempsDuMois._sum.duree ?? 0)} unite="jours" icone="Clock" href="/rh/temps" />
        )}
        <TuileIndicateur libelle="Habilitations à surveiller" valeur={habilitations.length} icone="ShieldAlert" ton={habilitations.length > 0 ? "attention" : "succes"} />
      </section>

      <Carte>
        <EnTeteCarte
          titre="Habilitations et formations à renouveler"
          description="Échéances dans les 60 jours ou dépassées."
          action={
            <Link href="/collaborateurs">
              <Bouton variante="discret" taille="sm">Collaborateurs<ArrowRight className="size-3.5" aria-hidden /></Bouton>
            </Link>
          }
        />
        {habilitations.length === 0 ? (
          <CorpsCarte>
            <p className="py-6 text-center text-[13px] text-[var(--texte-doux)]">Aucune habilitation à renouveler à court terme.</p>
          </CorpsCarte>
        ) : (
          <ul className="divide-y divide-[var(--bordure)]">
            {habilitations.map((h) => {
              const etat = etatHabilitation(h.dateExpiration);
              return (
                <li key={h.id}>
                  <Link href={`/collaborateurs/${h.collaborateur.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-survol)]">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">{h.libelle}</span>
                      <span className="block text-[12px] text-[var(--texte-faible)]">
                        {h.collaborateur.prenom} {h.collaborateur.nom} · {LIBELLE_TYPE_HABILITATION[h.type]}
                      </span>
                    </span>
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      {etat === "EXPIREE" ? (
                        <Badge ton="danger"><AlertTriangle className="size-3" aria-hidden />Expirée</Badge>
                      ) : (
                        <Badge ton="attention">Expire bientôt</Badge>
                      )}
                      <span className="text-[12.5px] text-[var(--texte-doux)]">{formatDate(h.dateExpiration)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Carte>
    </>
  );
}
