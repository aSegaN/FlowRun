import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { TYPES_CONTRAT, LIBELLE_TYPE_CONTRAT } from "@/lib/validation";
import { formatDate, formatMontant } from "@/lib/utils";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteCollaborateurs } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece, Avatar } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Collaborateurs" };
export const dynamic = "force-dynamic";

export default async function PageCollaborateurs({
  searchParams,
}: {
  searchParams: Promise<ParametresListe>;
}) {
  const session = await exigerPermission("collaborateur.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteCollaborateurs(parametres);

  const total = await prisma.collaborateur.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const collaborateurs = await prisma.collaborateur.findMany({
    where,
    orderBy,
    skip,
    take,
    include: { utilisateur: { select: { email: true, actif: true } } },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "collaborateur.creer");
  const voitCouts = peut(session, "collaborateur.modifier");

  return (
    <>
      <EnTetePage
        titre="Collaborateurs"
        description="Équipes internes et prestataires. Le rattachement a un compte FlowRun relie les saisies de l'application a la bonne personne."
        actions={
          <>
            <BoutonExport entite="collaborateurs" />
            {peutCreer && (
              <Link href="/collaborateurs/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouveau collaborateur
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Nom, matricule, fonction…" />
        <FiltreListe
          nom="contrat"
          libelle="Contrat"
          options={TYPES_CONTRAT.map((t) => ({ valeur: t, libelle: LIBELLE_TYPE_CONTRAT[t]! }))}
        />
        <FiltreListe nom="archives" libelle="État" options={[{ valeur: "1", libelle: "Archives uniquement" }]} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="nom" libelle="Collaborateur" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Fonction</CelluleTete>
              <CelluleTriable champ="departement" libelle="Departement" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Contrat</CelluleTete>
              <CelluleTriable champ="dateEntree" libelle="Entrée" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Compte</CelluleTete>
              {voitCouts && <CelluleTete aligneADroite>Salaire brut</CelluleTete>}
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {collaborateurs.length === 0 ? (
              <LigneVide colonnes={voitCouts ? 7 : 6}>
                <EtatVide
                  icone={<Users className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun collaborateur ne correspond" : "Aucun collaborateur"}
                  description="Referencez les équipes pour affecter les ressources aux projets."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/collaborateurs/nouveau">
                        <Bouton taille="sm">Créer le premier collaborateur</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              collaborateurs.map((c) => (
                <LigneTableau key={c.id} interactive>
                  <Cellule>
                    <Link href={`/collaborateurs/${c.id}`} className="group flex items-center gap-3">
                      <Avatar prenom={c.prenom} nom={c.nom} taille="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                          {c.prenom} {c.nom}
                        </span>
                        <CodePiece className="mt-0.5">{c.matricule}</CodePiece>
                      </span>
                    </Link>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{c.fonction ?? "—"}</Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{c.departement ?? "—"}</Cellule>
                  <Cellule>
                    <Badge ton="neutre">{LIBELLE_TYPE_CONTRAT[c.typeContrat] ?? c.typeContrat}</Badge>
                  </Cellule>
                  <Cellule className="text-[var(--texte-doux)]">{formatDate(c.dateEntree)}</Cellule>
                  <Cellule>
                    {c.utilisateur ? (
                      <Badge ton={c.utilisateur.actif ? "succes" : "neutre"}>
                        {c.utilisateur.actif ? "Actif" : "Desactive"}
                      </Badge>
                    ) : (
                      <span className="text-[12px] text-[var(--texte-faible)]">Aucun</span>
                    )}
                  </Cellule>
                  {voitCouts && (
                    <Cellule aligneADroite className="text-[var(--texte-doux)]">
                      {c.salaire ? `${formatMontant(c.salaire, false)} / mois` : "—"}
                    </Cellule>
                  )}
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="collaborateur" />
      </CadreTableau>
    </>
  );
}
