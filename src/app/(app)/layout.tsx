import { exigerSession } from "@/lib/autorisation";
import { navigationVisible } from "@/lib/navigation";
import { Coque } from "@/components/coque/coque";
import { deconnexion } from "@/app/actions-auth";

export default async function MiseEnPageApplication({ children }: { children: React.ReactNode }) {
  const session = await exigerSession();
  const groupes = navigationVisible(session);

  return (
    <Coque
      groupes={groupes}
      utilisateur={{
        prenom: session.prenom,
        nom: session.nom,
        email: session.email,
        roles: session.roles.map((r) => r.libelle),
      }}
      actionDeconnexion={deconnexion}
    >
      {children}
    </Coque>
  );
}
