import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { listeDepuisTexte } from "@/lib/utils";
import { EnTetePage } from "@/components/ui/divers";
import { Alerte } from "@/components/ui/champ";
import { CarteModule } from "./carte-module";

export const metadata: Metadata = { title: "Modules" };
export const dynamic = "force-dynamic";

export default async function PageModules() {
  const session = await exigerPermission("module.lire");

  const [modules, roles] = await Promise.all([
    prisma.module.findMany({ include: { restrictions: true }, orderBy: { rang: "asc" } }),
    prisma.role.findMany({ select: { id: true, code: true, libelle: true }, orderBy: { rang: "asc" } }),
  ]);

  const parCode = new Map(modules.map((m) => [m.code, m.libelle]));
  const modifiable = peut(session, "module.administrer");
  const actifs = modules.filter((m) => m.actif).length;

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Modules"
        description={`${actifs} module${actifs > 1 ? "s" : ""} actif${actifs > 1 ? "s" : ""} sur ${modules.length}. Désactiver un module le retire de la navigation et bloque ses actions côté serveur, sans jamais supprimer les données.`}
        fil={[{ libelle: "Administration" }, { libelle: "Modules" }]}
      />

      {!modifiable && (
        <Alerte ton="info" className="mb-4">
          Consultation seule : l&apos;activation des modules demande la permission
          « Administrer — Activation des modules ».
        </Alerte>
      )}

      <div className="space-y-3">
        {modules.map((m) => (
          <CarteModule
            key={m.id}
            module={{
              id: m.id,
              code: m.code,
              libelle: m.libelle,
              description: m.description,
              icone: m.icone,
              actif: m.actif,
              noyau: m.noyau,
              dependances: listeDepuisTexte(m.dependances).map((c) => parCode.get(c) ?? c),
              restrictions: m.restrictions.map((r) => r.roleId),
            }}
            roles={roles}
            modifiable={modifiable}
          />
        ))}
      </div>

      <p className="mt-6 text-[12px] leading-5 text-[var(--texte-faible)]">
        Les dépendances sont vérifiées dans les deux sens : un module ne s&apos;active pas si ses
        prerequis sont eteints, et ne s&apos;eteint pas si un module actif en depend. Le super
        administrateur conserve l&apos;accès à tous les modules actifs, afin de pouvoir revenir sur
        une restriction posee par erreur.
      </p>
    </div>
  );
}
