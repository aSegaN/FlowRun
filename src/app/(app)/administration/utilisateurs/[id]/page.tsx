import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { formatDateHeure } from "@/lib/utils";
import { EnTetePage } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";
import { Alerte } from "@/components/ui/champ";
import { Historique } from "@/components/historique";
import { FormulaireUtilisateur } from "../formulaire";
import { BoutonReinitialisation } from "./reinitialisation";
import { modifierUtilisateur } from "../../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const u = await prisma.utilisateur.findUnique({ where: { id }, select: { nom: true, prenom: true } });
  return { title: u ? `${u.prenom} ${u.nom}` : "Utilisateur" };
}

export default async function PageUtilisateurDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await exigerPermission("utilisateur.lire");
  const { id } = await params;

  const [utilisateur, roles] = await Promise.all([
    prisma.utilisateur.findUnique({
      where: { id },
      include: {
        roles: { include: { role: true } },
        collaborateur: { select: { id: true, matricule: true, nom: true, prenom: true } },
        sessions: {
          where: { revoqueLe: null, expireLe: { gt: new Date() } },
          orderBy: { creeLe: "desc" },
          take: 5,
        },
      },
    }),
    prisma.role.findMany({
      select: { id: true, code: true, libelle: true, description: true },
      orderBy: { rang: "asc" },
    }),
  ]);
  if (!utilisateur) notFound();

  const modifiable = peut(session, "utilisateur.modifier");
  const administrable = peut(session, "utilisateur.administrer");
  const estLuiMeme = utilisateur.id === session.id;

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre={`${utilisateur.prenom} ${utilisateur.nom}`}
        description={utilisateur.email}
        badge={
          <>
            {utilisateur.actif ? <Badge ton="succes">Actif</Badge> : <Badge ton="neutre">Desactive</Badge>}
            {utilisateur.doitChangerMdp && <Badge ton="attention">Mot de passe a changer</Badge>}
            {estLuiMeme && <Badge ton="marque">C&apos;est vous</Badge>}
          </>
        }
        fil={[
          { libelle: "Administration" },
          { libelle: "Utilisateurs", href: "/administration/utilisateurs" },
          { libelle: `${utilisateur.prenom} ${utilisateur.nom}` },
        ]}
      />

      <div className="space-y-4">
        <Carte>
          <EnTeteCarte titre="État du compte" />
          <CorpsCarte>
            <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <Donnee libelle="Derniere connexion">
                {utilisateur.derniereConnexion ? formatDateHeure(utilisateur.derniereConnexion) : "Jamais"}
              </Donnee>
              <Donnee libelle="Sessions ouvertes">{utilisateur.sessions.length}</Donnee>
              <Donnee libelle="Collaborateur rattache">
                {utilisateur.collaborateur ? (
                  <Link
                    href={`/collaborateurs/${utilisateur.collaborateur.id}`}
                    className="text-[var(--accent)] hover:underline"
                  >
                    {utilisateur.collaborateur.prenom} {utilisateur.collaborateur.nom}
                  </Link>
                ) : null}
              </Donnee>
            </dl>

            {utilisateur.bloqueJusqua && utilisateur.bloqueJusqua > new Date() && (
              <Alerte ton="danger" className="mt-4">
                Compte bloqué jusqu&apos;au {formatDateHeure(utilisateur.bloqueJusqua)} après
                plusieurs echecs de connexion. Une reinitialisation du mot de passe leve le blocage.
              </Alerte>
            )}

            {administrable && (
              <div className="mt-5">
                <BoutonReinitialisation
                  utilisateurId={utilisateur.id}
                  nom={`${utilisateur.prenom} ${utilisateur.nom}`}
                />
              </div>
            )}
          </CorpsCarte>
        </Carte>

        {modifiable ? (
          <FormulaireUtilisateur
            action={modifierUtilisateur.bind(null, id)}
            utilisateur={utilisateur}
            roles={roles}
            peutAttribuerSuperAdmin={session.estSuperAdmin}
            retourHref="/administration/utilisateurs"
          />
        ) : (
          <Carte>
            <EnTeteCarte titre="Rôles attribues" />
            <CorpsCarte>
              <div className="flex flex-wrap gap-1.5">
                {utilisateur.roles.map((r) => (
                  <Badge key={r.roleId} ton={r.role.code === "SUPER_ADMIN" ? "marque" : "neutre"}>
                    {r.role.libelle}
                  </Badge>
                ))}
              </div>
            </CorpsCarte>
          </Carte>
        )}

        <Historique entite="Utilisateur" entiteId={utilisateur.id} />
      </div>
    </div>
  );
}
