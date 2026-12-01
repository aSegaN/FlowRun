import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Wrench } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import {
  CATEGORIES_EQUIPEMENT, LIBELLE_CATEGORIE_EQUIPEMENT,
  ETATS_EQUIPEMENT, LIBELLE_ETAT_EQUIPEMENT,
} from "@/lib/validation";
import { formatDate, formatMontant } from "@/lib/utils";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteEquipements } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Equipements" };
export const dynamic = "force-dynamic";

export default async function PageEquipements({
  searchParams,
}: {
  searchParams: Promise<ParametresListe>;
}) {
  const session = await exigerPermission("equipement.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteEquipements(parametres);

  const total = await prisma.equipement.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const equipements = await prisma.equipement.findMany({
    where,
    orderBy,
    skip,
    take,
    include: { site: { select: { nom: true } } },
  });

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "equipement.creer");
  const maintenant = new Date();

  return (
    <>
      <EnTetePage
        titre="Équipements"
        description="Parc matériel : véhicules, groupes électrogènes, outillage et appareils de mesure. Les échéances de maintenance remontent sur le tableau de bord."
        actions={
          <>
            <BoutonExport entite="equipements" />
            {peutCreer && (
              <Link href="/equipements/nouveau">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouvel équipement
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Designation, code, serie, immatriculation…" />
        <FiltreListe
          nom="categorie"
          libelle="Catégorie"
          options={CATEGORIES_EQUIPEMENT.map((c) => ({ valeur: c, libelle: LIBELLE_CATEGORIE_EQUIPEMENT[c]! }))}
        />
        <FiltreListe
          nom="etat"
          libelle="État"
          options={ETATS_EQUIPEMENT.map((e) => ({ valeur: e, libelle: LIBELLE_ETAT_EQUIPEMENT[e]! }))}
        />
        <FiltreListe nom="archives" libelle="Archive" options={[{ valeur: "1", libelle: "Archives uniquement" }]} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="libelle" libelle="Équipement" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Catégorie</CelluleTete>
              <CelluleTriable champ="etat" libelle="État" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Affectation</CelluleTete>
              <CelluleTriable champ="prochaineMaintenance" libelle="Maintenance" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete aligneADroite>Valeur</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {equipements.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<Wrench className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucun equipement ne correspond" : "Aucun equipement enregistre"}
                  description="Inventoriez le parc pour suivre les affectations et les maintenances."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/equipements/nouveau">
                        <Bouton taille="sm">Créer le premier équipement</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              equipements.map((e) => {
                const echeanceProche =
                  e.prochaineMaintenance !== null &&
                  e.prochaineMaintenance <= new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
                const depasse = e.prochaineMaintenance !== null && e.prochaineMaintenance < maintenant;
                return (
                  <LigneTableau key={e.id} interactive>
                    <Cellule>
                      <Link href={`/equipements/${e.id}`} className="group block">
                        <span className="block font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
                          {e.libelle}
                        </span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <CodePiece>{e.code}</CodePiece>
                          {e.immatriculation && (
                            <span className="text-[11.5px] text-[var(--texte-faible)]">
                              {e.immatriculation}
                            </span>
                          )}
                        </span>
                      </Link>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">
                      {LIBELLE_CATEGORIE_EQUIPEMENT[e.categorie]}
                    </Cellule>
                    <Cellule>
                      <BadgeStatut statut={e.etat} libelle={LIBELLE_ETAT_EQUIPEMENT[e.etat]} />
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{e.site?.nom ?? "—"}</Cellule>
                    <Cellule>
                      {e.prochaineMaintenance ? (
                        <Badge ton={depasse ? "danger" : echeanceProche ? "attention" : "neutre"}>
                          {formatDate(e.prochaineMaintenance)}
                        </Badge>
                      ) : (
                        <span className="text-[var(--texte-faible)]">—</span>
                      )}
                    </Cellule>
                    <Cellule aligneADroite className="text-[var(--texte-doux)]">
                      {e.valeurAcquisition ? formatMontant(e.valeurAcquisition, false) : "—"}
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="equipement" />
      </CadreTableau>
    </>
  );
}
