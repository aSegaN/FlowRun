import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerModule, peut } from "@/lib/autorisation";
import { lireSession } from "@/lib/session";
import { LIBELLE_NATURE_INCIDENT, NATURES_INCIDENT, niveauCriticite, actionEnRetard } from "@/lib/qhse";
import { nomsCollaborateurs } from "@/lib/noms";
import { formatDate } from "@/lib/utils";
import { EnTetePage, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { TuileIndicateur, BarreRepartition } from "@/components/ui/tuile";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { OngletsQhse } from "./onglets";

export const metadata: Metadata = { title: "QHSE" };
export const dynamic = "force-dynamic";

export default async function PageQhse() {
  await exigerModule("qhse");
  const session = await lireSession();
  if (!session) return null;

  const debutAnnee = new Date(new Date().getFullYear(), 0, 1);

  const [incidentsAnnee, incidentsOuverts, risques, risquesEleves, actionsOuvertes, actionsRetard, incidents] = await Promise.all([
    prisma.incident.count({ where: { date: { gte: debutAnnee } } }),
    prisma.incident.count({ where: { statut: { not: "CLOTURE" } } }),
    prisma.risque.count({ where: { statut: { not: "CLOTURE" } } }),
    prisma.risque.count({ where: { statut: { not: "CLOTURE" }, criticite: { gte: 9 } } }),
    prisma.actionCorrective.count({ where: { statut: { in: ["A_FAIRE", "EN_COURS"] } } }),
    prisma.actionCorrective.findMany({
      where: { statut: { in: ["A_FAIRE", "EN_COURS"] }, dateEcheance: { not: null, lt: new Date() } },
      orderBy: { dateEcheance: "asc" }, take: 8,
      include: { incident: { select: { id: true, numero: true } }, risque: { select: { numero: true } } },
    }),
    prisma.incident.findMany({ where: { date: { gte: debutAnnee } }, select: { nature: true } }),
  ]);

  const noms = await nomsCollaborateurs(actionsRetard.map((a) => a.responsableId));

  const repartitionNature = NATURES_INCIDENT.map((n) => ({
    libelle: LIBELLE_NATURE_INCIDENT[n]!,
    valeur: incidents.filter((i) => i.nature === n).length,
  })).filter((x) => x.valeur > 0);

  return (
    <>
      <EnTetePage titre="QHSE" description="Sécurité, santé, environnement et qualité — indicateurs et suivi." fil={[{ libelle: "QHSE" }]} />
      <OngletsQhse actif="apercu" session={session} />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="Incidents cette année" valeur={incidentsAnnee} icone="ShieldAlert" href="/qhse/incidents" />
        <TuileIndicateur libelle="Incidents ouverts" valeur={incidentsOuverts} icone="AlertTriangle" ton={incidentsOuverts > 0 ? "attention" : "succes"} href="/qhse/incidents" />
        <TuileIndicateur libelle="Risques élevés / majeurs" valeur={risquesEleves} precision={`sur ${risques} risques suivis`} icone="Gauge" ton={risquesEleves > 0 ? "danger" : "succes"} href="/qhse/risques" />
        <TuileIndicateur libelle="Actions en retard" valeur={actionsRetard.length} precision={`${actionsOuvertes} ouvertes`} icone="ClipboardList" ton={actionsRetard.length > 0 ? "danger" : "succes"} href="/qhse/actions" />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Carte className="lg:col-span-2">
          <EnTeteCarte
            titre="Actions correctives en retard"
            action={<Link href="/qhse/actions"><Bouton variante="discret" taille="sm">Tout voir<ArrowRight className="size-3.5" aria-hidden /></Bouton></Link>}
          />
          {actionsRetard.length === 0 ? (
            <CorpsCarte><p className="py-6 text-center text-[13px] text-[var(--texte-doux)]">Aucune action en retard. Bon suivi.</p></CorpsCarte>
          ) : (
            <ul className="divide-y divide-[var(--bordure)]">
              {actionsRetard.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium text-[var(--texte)]">{a.libelle}</span>
                    <span className="block text-[12px] text-[var(--texte-faible)]">
                      <CodePiece>{a.numero}</CodePiece>
                      {a.responsableId ? ` · ${noms.get(a.responsableId) ?? "—"}` : ""}
                    </span>
                  </span>
                  <Badge ton="danger">Échéance {formatDate(a.dateEcheance)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Carte>

        <Carte>
          <EnTeteCarte titre="Incidents par nature" description="Année en cours." />
          <CorpsCarte>
            {repartitionNature.length === 0 ? (
              <p className="text-[13px] text-[var(--texte-doux)]">Aucun incident déclaré cette année.</p>
            ) : (
              <BarreRepartition lignes={repartitionNature} total={incidentsAnnee} />
            )}
          </CorpsCarte>
        </Carte>
      </div>
    </>
  );
}
