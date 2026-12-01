import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { formatDateHeure } from "@/lib/utils";
import { ACTIONS_AUDIT, LIBELLE_ACTION_AUDIT, type ActionAudit } from "@/lib/audit";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteAudit } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide } from "@/components/ui/divers";
import { BadgeStatut } from "@/components/ui/badge";
import { BoutonExport } from "@/components/bouton-export";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";

export const metadata: Metadata = { title: "Journal d'audit" };
export const dynamic = "force-dynamic";

const ENTITES = [
  "Utilisateur", "Role", "Module", "Societe", "Tiers", "Contact", "Site",
  "Prestation", "Equipement", "Collaborateur", "Projet", "Document", "Permission",
];

export default async function PageAudit({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  await exigerPermission("audit.lire");
  const parametres = await searchParams;

  const { where, orderBy } = requeteAudit(parametres);

  const total = await prisma.journalAudit.count({ where });
  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const entrees = await prisma.journalAudit.findMany({
    where,
    orderBy,
    skip,
    take,
  });

  const simples = parametresSimples(parametres);

  return (
    <>
      <EnTetePage
        titre="Journal d'audit"
        description="Trace intégrale des opérations : connexions, créations, modifications, validations, annulations, accès refuses et parametrages. Les entrées ne sont ni modifiables ni supprimables depuis l'application."
        fil={[{ libelle: "Administration" }, { libelle: "Journal d'audit" }]}
        actions={<BoutonExport entite="audit" />}
      />

      <BarreFiltres>
        <ChampRecherche placeholder="Resume, acteur, identifiant…" />
        <FiltreListe
          nom="action"
          libelle="Action"
          options={ACTIONS_AUDIT.map((a) => ({ valeur: a, libelle: LIBELLE_ACTION_AUDIT[a] }))}
        />
        <FiltreListe
          nom="entite"
          libelle="Entité"
          options={ENTITES.map((e) => ({ valeur: e, libelle: e }))}
        />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTete>Horodatage</CelluleTete>
              <CelluleTete>Acteur</CelluleTete>
              <CelluleTete>Action</CelluleTete>
              <CelluleTete>Entité</CelluleTete>
              <CelluleTete>Resume</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {entrees.length === 0 ? (
              <LigneVide colonnes={5}>
                <EtatVide
                  icone={<ScrollText className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucune entree ne correspond" : "Journal vide"}
                />
              </LigneVide>
            ) : (
              entrees.map((e) => (
                <LigneTableau key={e.id}>
                  <Cellule className="text-[12.5px] whitespace-nowrap text-[var(--texte-doux)]">
                    {formatDateHeure(e.horodatage)}
                  </Cellule>
                  <Cellule className="text-[12.5px]">
                    <span className="block text-[var(--texte)]">
                      {e.acteur.replace(/<.*>/, "").trim() || "systeme"}
                    </span>
                    {e.adresseIp && (
                      <span className="block font-mono text-[11px] text-[var(--texte-faible)]">
                        {e.adresseIp}
                      </span>
                    )}
                  </Cellule>
                  <Cellule>
                    <BadgeStatut
                      statut={e.action}
                      libelle={LIBELLE_ACTION_AUDIT[e.action as ActionAudit] ?? e.action}
                    />
                  </Cellule>
                  <Cellule className="text-[12.5px] text-[var(--texte-doux)]">{e.entite}</Cellule>
                  <Cellule className="text-[12.5px]">{e.resume}</Cellule>
                </LigneTableau>
              ))
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="entree" />
      </CadreTableau>
    </>
  );
}
