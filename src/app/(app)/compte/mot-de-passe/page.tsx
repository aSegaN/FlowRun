import type { Metadata } from "next";
import { exigerSession } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { FormulaireMotDePasse } from "./formulaire";

export const metadata: Metadata = { title: "Changer mon mot de passe" };
export const dynamic = "force-dynamic";

export default async function PageMotDePasse() {
  await exigerSession();
  return (
    <div className="mx-auto max-w-xl">
      <EnTetePage
        titre="Changer mon mot de passe"
        fil={[{ libelle: "Mon compte", href: "/compte" }, { libelle: "Mot de passe" }]}
      />
      <FormulaireMotDePasse />
    </div>
  );
}
