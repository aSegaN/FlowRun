import { peut } from "@/lib/autorisation";
import type { UtilisateurSession } from "@/lib/session";
import { Onglets } from "@/components/onglets";

export function OngletsQhse({ actif, session }: { actif: string; session: UtilisateurSession }) {
  return (
    <Onglets
      actif={actif}
      onglets={[
        { cle: "apercu", libelle: "Aperçu", href: "/qhse" },
        { cle: "incidents", libelle: "Incidents", href: "/qhse/incidents", visible: peut(session, "incident.lire") },
        { cle: "risques", libelle: "Registre des risques", href: "/qhse/risques", visible: peut(session, "risque.lire") },
        { cle: "actions", libelle: "Plans d'actions", href: "/qhse/actions", visible: peut(session, "action_corrective.lire") },
      ]}
    />
  );
}
