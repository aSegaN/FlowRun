import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { construireGroupesPermissions } from "@/lib/groupes-permissions";
import { EnTetePage, Avatar } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";
import { Alerte } from "@/components/ui/champ";
import { Historique } from "@/components/historique";
import { MatricePermissions } from "../matrice";
import { BoutonSuppressionRole } from "./suppression";
import { enregistrerPermissionsRole } from "../../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const r = await prisma.role.findUnique({ where: { id }, select: { libelle: true } });
  return { title: r?.libelle ?? "Role" };
}

export default async function PageRoleDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("role.lire");
  const { id } = await params;

  const [role, permissions] = await Promise.all([
    prisma.role.findUnique({
      where: { id },
      include: {
        permissions: { include: { permission: true } },
        utilisateurs: {
          include: { utilisateur: { select: { id: true, nom: true, prenom: true, email: true, actif: true } } },
        },
      },
    }),
    prisma.permission.findMany({ select: { code: true, ressource: true, action: true, moduleCode: true } }),
  ]);
  if (!role) notFound();

  const estSuperAdmin = role.code === "SUPER_ADMIN";
  const modifiable = peut(session, "role.administrer") && !estSuperAdmin;
  const supprimable =
    peut(session, "role.annuler") && !role.systeme && role.utilisateurs.length === 0;

  const codesActuels = estSuperAdmin
    ? permissions.map((p) => p.code)
    : role.permissions.map((p) => p.permission.code);

  return (
    <div className="mx-auto max-w-5xl">
      <EnTetePage
        titre={role.libelle}
        description={role.description ?? undefined}
        badge={
          <>
            {role.systeme ? <Badge ton="neutre">Rôle système</Badge> : <Badge ton="info">Personnalise</Badge>}
            <Badge ton="marque">
              {estSuperAdmin ? "Toutes les permissions" : `${codesActuels.length} permissions`}
            </Badge>
          </>
        }
        fil={[
          { libelle: "Administration" },
          { libelle: "Roles", href: "/administration/roles" },
          { libelle: role.libelle },
        ]}
        actions={
          supprimable ? (
            <BoutonSuppressionRole roleId={role.id} libelle={role.libelle} />
          ) : undefined
        }
      />

      {estSuperAdmin && (
        <Alerte ton="info" className="mb-4">
          Le super administrateur porte toutes les permissions par construction, y compris celles
          des modules livrés plus tard. Ce rôle n&apos;est pas modifiable : c&apos;est le filet de
          sécurité qui garantit qu&apos;un accès reste toujours possible.
        </Alerte>
      )}

      {role.utilisateurs.length > 0 && (
        <Carte className="mb-4">
          <EnTeteCarte
            titre={`Comptes portant ce role (${role.utilisateurs.length})`}
            description="Toute modification des permissions s'applique immédiatement a ces comptes."
          />
          <ul className="divide-y divide-[var(--bordure)]">
            {role.utilisateurs.map((ur) => (
              <li key={ur.utilisateurId}>
                <Link
                  href={`/administration/utilisateurs/${ur.utilisateur.id}`}
                  className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-[var(--surface-survol)]"
                >
                  <Avatar prenom={ur.utilisateur.prenom} nom={ur.utilisateur.nom} taille="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-[var(--texte)]">
                      {ur.utilisateur.prenom} {ur.utilisateur.nom}
                    </span>
                    <span className="block truncate text-[11.5px] text-[var(--texte-faible)]">
                      {ur.utilisateur.email}
                    </span>
                  </span>
                  {!ur.utilisateur.actif && <Badge ton="neutre">Desactive</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        </Carte>
      )}

      <MatricePermissions
        action={enregistrerPermissionsRole.bind(null, id)}
        role={role}
        groupes={construireGroupesPermissions(permissions)}
        permissionsInitiales={codesActuels}
        modifiable={modifiable}
      />

      <div className="mt-4">
        <Historique entite="Role" entiteId={role.id} />
      </div>
    </div>
  );
}
