import type { Metadata } from "next";
import { exigerPermission } from "@/lib/autorisation";
import { apercuProchainNumero } from "@/lib/numerotation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireDevis } from "../../formulaire-devis";
import { chargerReferencesVente } from "../../charger";
import { creerDevis } from "../../actions";

export const metadata: Metadata = { title: "Nouveau devis" };
export const dynamic = "force-dynamic";

export default async function PageNouveauDevis() {
  await exigerPermission("devis.creer");
  const [refs, prochainNumero] = await Promise.all([
    chargerReferencesVente(),
    apercuProchainNumero("DEVIS"),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <EnTetePage
        titre="Nouveau devis"
        fil={[{ libelle: "Commercial" }, { libelle: "Devis", href: "/commercial/devis" }, { libelle: "Nouveau" }]}
      />
      <FormulaireDevis
        action={creerDevis}
        clients={refs.clients}
        projets={refs.projets}
        prestations={refs.prestations}
        assujettiTva={refs.assujettiTva}
        tauxTvaDefaut={refs.tauxTvaDefaut}
        dureeValiditeDefaut={refs.dureeValiditeDefaut}
        prochainNumero={prochainNumero}
        retourHref="/commercial/devis"
      />
    </div>
  );
}
