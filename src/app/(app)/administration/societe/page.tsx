import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { EnTetePage } from "@/components/ui/divers";
import { Alerte } from "@/components/ui/champ";
import { Historique } from "@/components/historique";
import { FormulaireSociete } from "./formulaire";

export const metadata: Metadata = { title: "Parametres de la societe" };
export const dynamic = "force-dynamic";

const DEFAUT = {
  raisonSociale: "",
  nomCommercial: "",
  formeJuridique: null,
  ninea: null,
  rccm: null,
  adresse: null,
  commune: null,
  departement: null,
  region: null,
  pays: "Senegal",
  telephone: null,
  email: null,
  siteWeb: null,
  assujettiTva: false,
  tauxTva: 18,
  mentionFranchise: "",
  delaiPaiementJours: 30,
  conditionsDevis: null,
  piedDePage: null,
};

export default async function PageSociete() {
  const session = await exigerPermission("societe.lire");
  const societe = (await prisma.societe.findUnique({ where: { id: "societe" } })) ?? DEFAUT;
  const modifiable = peut(session, "societe.modifier");

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Paramètrès de la société"
        description="Identite legale, coordonnees, regime fiscal et mentions reprises sur tous les documents emis."
        fil={[{ libelle: "Administration" }, { libelle: "Societe" }]}
      />

      {!modifiable && (
        <Alerte ton="info" className="mb-4">
          Consultation seule : la modification des parametres de la societe demande la permission
          correspondante.
        </Alerte>
      )}

      {modifiable ? (
        <FormulaireSociete societe={societe} />
      ) : (
        <div className="carte p-5">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {[
              ["Denomination legale", societe.raisonSociale],
              ["Nom commercial", societe.nomCommercial],
              ["Forme juridique", societe.formeJuridique],
              ["NINEA", societe.ninea],
              ["RCCM", societe.rccm],
              ["Telephone", societe.telephone],
              ["Adresse", [societe.adresse, societe.commune, societe.region].filter(Boolean).join(", ")],
              ["Regime", societe.assujettiTva ? `Reel — TVA ${societe.tauxTva} %` : "CGU — sans TVA"],
            ].map(([libelle, valeur]) => (
              <div key={String(libelle)}>
                <dt className="text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">
                  {libelle}
                </dt>
                <dd className="mt-1 text-sm text-[var(--texte)]">{valeur || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="mt-4">
        <Historique entite="Societe" entiteId="societe" titre="Historique du paramétrage" />
      </div>
    </div>
  );
}
