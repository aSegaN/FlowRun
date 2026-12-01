import { prisma } from "@/lib/prisma";
import { lireSession } from "@/lib/session";
import { peut } from "@/lib/autorisation";
import { formatDateHeure } from "@/lib/utils";
import { LIBELLE_ACTION_AUDIT, type ActionAudit } from "@/lib/audit";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { BadgeStatut } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/divers";

/**
 * Fil d'activite d'une entite, lu directement dans le journal d'audit.
 * Affiche seulement si la session porte la permission `audit.lire` : la
 * tracabilite est une donnee sensible.
 */
export async function Historique({
  entite,
  entiteId,
  limite = 12,
  titre = "Historique",
}: {
  entite: string;
  entiteId: string;
  limite?: number;
  titre?: string;
}) {
  const session = await lireSession();
  if (!peut(session, "audit.lire")) return null;

  const entrees = await prisma.journalAudit.findMany({
    where: { entite, entiteId },
    orderBy: { horodatage: "desc" },
    take: limite,
  });

  return (
    <Carte>
      <EnTeteCarte titre={titre} description="Opérations enregistrees sur cette fiche." />
      {entrees.length === 0 ? (
        <CorpsCarte>
          <EtatVide titre="Aucune opération enregistrée" />
        </CorpsCarte>
      ) : (
        <ol className="divide-y divide-[var(--bordure)]">
          {entrees.map((e) => (
            <li key={e.id} className="px-5 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-[13px] leading-5 text-[var(--texte)]">{e.resume}</p>
                <BadgeStatut
                  statut={e.action}
                  libelle={LIBELLE_ACTION_AUDIT[e.action as ActionAudit] ?? e.action}
                  className="shrink-0"
                />
              </div>
              <p className="mt-0.5 text-[11.5px] text-[var(--texte-faible)]">
                {e.acteur.replace(/<.*>/, "").trim() || "systeme"} · {formatDateHeure(e.horodatage)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Carte>
  );
}
