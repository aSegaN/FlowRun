import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerSession } from "@/lib/autorisation";
import { formatDateHeure } from "@/lib/utils";
import { MODULES } from "@/lib/catalogue";
import { EnTetePage, Avatar } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte, Donnee } from "@/components/ui/carte";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Alerte } from "@/components/ui/champ";

export const metadata: Metadata = { title: "Mon compte" };
export const dynamic = "force-dynamic";

export default async function PageCompte() {
  const session = await exigerSession();

  const utilisateur = await prisma.utilisateur.findUnique({
    where: { id: session.id },
    include: {
      collaborateur: { select: { id: true, matricule: true, fonction: true } },
      sessions: {
        where: { revoqueLe: null, expireLe: { gt: new Date() } },
        orderBy: { creeLe: "desc" },
      },
    },
  });

  const modulesAccessibles = MODULES.filter((m) => session.modules.has(m.code));

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage
        titre="Mon compte"
        description="Vos informations, vos rôles et le périmètre auquel vous avez accès."
      />

      {utilisateur?.doitChangerMdp && (
        <Alerte ton="attention" className="mb-4" titre="Mot de passe provisoire">
          Votre mot de passe a ete defini par un administrateur. Changez-le des maintenant : tant
          qu&apos;il n&apos;est pas remplace, il est connu d&apos;une autre personne.
        </Alerte>
      )}

      <div className="space-y-4">
        <Carte>
          <EnTeteCarte
            titre="Identite"
            action={
              <Link href="/compte/mot-de-passe">
                <Bouton variante="secondaire" taille="sm">
                  <KeyRound className="size-3.5" aria-hidden />
                  Changer le mot de passe
                </Bouton>
              </Link>
            }
          />
          <CorpsCarte>
            <div className="mb-5 flex items-center gap-3">
              <Avatar prenom={session.prenom} nom={session.nom} taille="lg" />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[var(--texte)]">
                  {session.prenom} {session.nom}
                </p>
                <p className="truncate text-[13px] text-[var(--texte-doux)]">{session.email}</p>
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <Donnee libelle="Fonction">{session.fonction}</Donnee>
              <Donnee libelle="Téléphone">{utilisateur?.telephone}</Donnee>
              <Donnee libelle="Derniere connexion">
                {utilisateur?.derniereConnexion ? formatDateHeure(utilisateur.derniereConnexion) : "—"}
              </Donnee>
              <Donnee libelle="Sessions ouvertes">{utilisateur?.sessions.length ?? 0}</Donnee>
              <Donnee libelle="Fiche collaborateur">
                {utilisateur?.collaborateur ? (
                  <Link
                    href={`/collaborateurs/${utilisateur.collaborateur.id}`}
                    className="text-[var(--accent)] hover:underline"
                  >
                    {utilisateur.collaborateur.matricule}
                  </Link>
                ) : null}
              </Donnee>
            </dl>
          </CorpsCarte>
        </Carte>

        <Carte>
          <EnTeteCarte
            titre="Rôles et périmètre"
            description="Vos droits sont la somme des permissions portees par vos rôles."
          />
          <CorpsCarte className="space-y-5">
            <div>
              <p className="mb-2 text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">
                Rôles
              </p>
              <div className="flex flex-wrap gap-1.5">
                {session.roles.length === 0 ? (
                  <span className="text-[13px] text-[var(--texte-doux)]">Aucun rôle attribue.</span>
                ) : (
                  session.roles.map((r) => (
                    <Badge key={r.code} ton={r.code === "SUPER_ADMIN" ? "marque" : "neutre"}>
                      {r.libelle}
                    </Badge>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">
                Modules accessibles ({modulesAccessibles.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {modulesAccessibles.map((m) => (
                  <Badge key={m.code} ton="info">
                    {m.libelle}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium tracking-wide text-[var(--texte-faible)] uppercase">
                Permissions
              </p>
              <p className="text-[13px] text-[var(--texte-doux)]">
                {session.estSuperAdmin
                  ? "Toutes les permissions, y compris celles des modules livres ulterieurement."
                  : `${session.permissions.size} permission${session.permissions.size > 1 ? "s" : ""} accordee${session.permissions.size > 1 ? "s" : ""}.`}
              </p>
            </div>
          </CorpsCarte>
        </Carte>
      </div>
    </div>
  );
}
