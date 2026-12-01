import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { formatDateHeure } from "@/lib/utils";
import { EnTetePage, EtatVide, Avatar } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { Badge } from "@/components/ui/badge";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Utilisateurs" };
export const dynamic = "force-dynamic";

export default async function PageUtilisateurs() {
  const session = await exigerPermission("utilisateur.lire");

  const utilisateurs = await prisma.utilisateur.findMany({
    where: { archiveLe: null },
    include: {
      roles: { include: { role: { select: { libelle: true, code: true } } } },
      collaborateur: { select: { id: true, matricule: true } },
    },
    orderBy: [{ actif: "desc" }, { nom: "asc" }],
  });

  const peutCreer = peut(session, "utilisateur.creer");

  return (
    <>
      <EnTetePage
        titre="Utilisateurs"
        description="Comptes d'accès a FlowRun. Les droits proviennent des rôles attribues ; aucun droit n'est accorde en dehors d'un rôle."
        fil={[{ libelle: "Administration" }, { libelle: "Utilisateurs" }]}
        actions={
          peutCreer ? (
            <Link href="/administration/utilisateurs/nouveau">
              <Bouton>
                <Plus className="size-4" aria-hidden />
                Nouveau compte
              </Bouton>
            </Link>
          ) : undefined
        }
      />

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Utilisateur</CelluleTete>
              <CelluleTete>Rôles</CelluleTete>
              <CelluleTete>Fonction</CelluleTete>
              <CelluleTete>État</CelluleTete>
              <CelluleTete>Derniere connexion</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {utilisateurs.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide titre="Aucun compte" />
              </LigneVide>
            ) : (
              utilisateurs.map((u) => (
                <LigneTableau key={u.id} interactive>
                  <Cellule>
                    <Link
                      href={`/administration/utilisateurs/${u.id}`}
                      className="group flex items-center gap-3"
                    >
                      <Avatar prenom={u.prenom} nom={u.nom} taille="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                          {u.prenom} {u.nom}
                        </span>
                        <span className="block truncate text-[12px] text-[var(--texte-faible)]">
                          {u.email}
                        </span>
                      </span>
                    </Link>
                  </Cellule>
                  <Cellule>
                    <span className="flex flex-wrap gap-1">
                      {u.roles.length === 0 ? (
                        <span className="text-[12px] text-[var(--texte-faible)]">Aucun rôle</span>
                      ) : (
                        u.roles.map((r) => (
                          <Badge
                            key={r.roleId}
                            ton={r.role.code === "SUPER_ADMIN" ? "marque" : "neutre"}
                          >
                            {r.role.libelle}
                          </Badge>
                        ))
                      )}
                    </span>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{u.fonction ?? "—"}</Cellule>
                  <Cellule>
                    {u.bloqueJusqua && u.bloqueJusqua > new Date() ? (
                      <Badge ton="danger">Bloque</Badge>
                    ) : u.actif ? (
                      <Badge ton="succes">Actif</Badge>
                    ) : (
                      <Badge ton="neutre">Desactive</Badge>
                    )}
                    {u.doitChangerMdp && (
                      <Badge ton="attention" className="ml-1.5">
                        Mot de passe a changer
                      </Badge>
                    )}
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">
                    {u.derniereConnexion ? formatDateHeure(u.derniereConnexion) : "Jamais"}
                  </Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
      </CadreTableau>
    </>
  );
}
