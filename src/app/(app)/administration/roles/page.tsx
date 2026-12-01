import type { Metadata } from "next";
import Link from "next/link";
import { Plus, KeyRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";

export const metadata: Metadata = { title: "Roles et permissions" };
export const dynamic = "force-dynamic";

export default async function PageRoles() {
  const session = await exigerPermission("role.lire");

  const [roles, nbPermissions] = await Promise.all([
    prisma.role.findMany({
      include: { _count: { select: { permissions: true, utilisateurs: true } } },
      orderBy: { rang: "asc" },
    }),
    prisma.permission.count(),
  ]);

  const peutCreer = peut(session, "role.creer");

  return (
    <>
      <EnTetePage
        titre="Rôles et permissions"
        description="Un rôle regroupe des permissions ; un utilisateur cumule celles de ses rôles. Toute autorisation est vérifiée côté serveur, à chaque requête."
        fil={[{ libelle: "Administration" }, { libelle: "Roles" }]}
        actions={
          peutCreer ? (
            <Link href="/administration/roles/nouveau">
              <Bouton>
                <Plus className="size-4" aria-hidden />
                Nouveau rôle
              </Bouton>
            </Link>
          ) : undefined
        }
      />

      {roles.length === 0 ? (
        <Carte>
          <EtatVide titre="Aucun rôle" icone={<KeyRound className="size-5" />} />
        </Carte>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((r) => {
            const couverture =
              r.code === "SUPER_ADMIN"
                ? 100
                : nbPermissions > 0
                  ? Math.round((r._count.permissions / nbPermissions) * 100)
                  : 0;
            return (
              <Link
                key={r.id}
                href={`/administration/roles/${r.id}`}
                className="carte block p-4 transition-colors hover:bg-[var(--surface-survol)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-[14.5px] font-semibold text-[var(--texte)]">
                      {r.libelle}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11.5px] text-[var(--texte-faible)]">{r.code}</p>
                  </div>
                  {r.systeme ? (
                    <Badge ton={r.code === "SUPER_ADMIN" ? "marque" : "neutre"}>Système</Badge>
                  ) : (
                    <Badge ton="info">Personnalise</Badge>
                  )}
                </div>

                {r.description && (
                  <p className="mt-2 line-clamp-3 text-[12.5px] leading-5 text-[var(--texte-doux)]">
                    {r.description}
                  </p>
                )}

                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-[11.5px] text-[var(--texte-faible)]">
                    <span>
                      {r.code === "SUPER_ADMIN" ? "Toutes" : r._count.permissions} permission
                      {r._count.permissions > 1 ? "s" : ""}
                    </span>
                    <span>
                      {r._count.utilisateurs} compte{r._count.utilisateurs > 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--surface-douce)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(couverture, 2)}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
