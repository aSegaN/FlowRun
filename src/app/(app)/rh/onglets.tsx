import { peut } from "@/lib/autorisation";
import type { UtilisateurSession } from "@/lib/session";
import { Onglets } from "@/components/onglets";

export function OngletsRh({ actif, session }: { actif: string; session: UtilisateurSession }) {
  return (
    <Onglets
      actif={actif}
      onglets={[
        { cle: "apercu", libelle: "Aperçu", href: "/rh" },
        { cle: "absences", libelle: "Absences et congés", href: "/rh/absences", visible: peut(session, "absence.lire") },
        { cle: "temps", libelle: "Feuilles de temps", href: "/rh/temps", visible: peut(session, "feuille_temps.lire") },
        { cle: "collaborateurs", libelle: "Collaborateurs", href: "/collaborateurs", visible: peut(session, "collaborateur.lire") },
      ]}
    />
  );
}
