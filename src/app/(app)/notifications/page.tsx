import Link from "next/link";
import type { Metadata } from "next";
import { exigerSession } from "@/lib/autorisation";
import { listerNotifications } from "@/lib/notifications";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { Carte } from "@/components/ui/carte";
import { Badge, type TonBadge } from "@/components/ui/badge";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { formatDateHeure } from "@/lib/utils";
import { marquerNotificationLue, marquerToutesNotificationsLues } from "./actions";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

const TON: Record<string, TonBadge> = {
  INFO: "info",
  SUCCES: "succes",
  ALERTE: "attention",
  CRITIQUE: "danger",
};
const LIBELLE_NIVEAU: Record<string, string> = {
  INFO: "Info",
  SUCCES: "Succès",
  ALERTE: "Alerte",
  CRITIQUE: "Critique",
};

export default async function PageNotifications() {
  const session = await exigerSession();
  const notifications = await listerNotifications(session.id, 50);
  const nonLues = notifications.filter((n) => !n.lu).length;

  return (
    <div className="space-y-5">
      <EnTetePage
        titre="Notifications"
        description="Alertes sur les tâches et événements importants qui vous concernent."
        badge={nonLues > 0 ? <Badge ton="attention">{nonLues} non lue{nonLues > 1 ? "s" : ""}</Badge> : undefined}
        actions={
          nonLues > 0 ? (
            <form action={marquerToutesNotificationsLues}>
              <BoutonSoumettre variante="secondaire" taille="sm">
                Tout marquer comme lu
              </BoutonSoumettre>
            </form>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EtatVide titre="Aucune notification" description="Vous êtes à jour : rien à signaler pour le moment." />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <Carte
              key={n.id}
              className={n.lu ? "p-4 opacity-70" : "p-4 border-l-2 border-l-[var(--accent)]"}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge ton={TON[n.niveau] ?? "neutre"}>{LIBELLE_NIVEAU[n.niveau] ?? n.niveau}</Badge>
                    <span className="font-medium text-[var(--texte)]">{n.titre}</span>
                    {!n.lu && <span className="size-2 rounded-full bg-[var(--accent)]" aria-label="non lue" />}
                  </div>
                  <p className="mt-1 text-[13.5px] text-[var(--texte-doux)]">{n.message}</p>
                  <p className="mt-1 text-[11.5px] text-[var(--texte-faible)]">{formatDateHeure(n.creeLe)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {n.lien && (
                    <Bouton asChild variante="secondaire" taille="sm">
                      <Link href={n.lien}>Ouvrir</Link>
                    </Bouton>
                  )}
                  {!n.lu && (
                    <form action={marquerNotificationLue.bind(null, n.id)}>
                      <BoutonSoumettre variante="lien" taille="sm">
                        Marquer lu
                      </BoutonSoumettre>
                    </form>
                  )}
                </div>
              </div>
            </Carte>
          ))}
        </div>
      )}
    </div>
  );
}
