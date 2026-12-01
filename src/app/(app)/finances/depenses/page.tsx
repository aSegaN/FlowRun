import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ReceiptText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { formatDate, formatMontant } from "@/lib/utils";
import { LIBELLE_CATEGORIE_DEPENSE, CATEGORIES_DEPENSE } from "@/lib/validation-ventes";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs,
  type ParametresListe,
} from "@/lib/liste";
import { requeteDepenses } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge, BadgeStatut } from "@/components/ui/badge";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, CelluleTriable, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";
import { ActionsDepense } from "./actions-ligne";

export const metadata: Metadata = { title: "Dépenses" };
export const dynamic = "force-dynamic";

const STATUTS = ["BROUILLON", "SOUMISE", "APPROUVEE", "PAYEE", "REJETEE"];
const LIBELLE_STATUT: Record<string, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "À approuver",
  APPROUVEE: "Approuvée",
  PAYEE: "Payée",
  REJETEE: "Rejetée",
};

export default async function PageDepenses({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("depense.lire");
  const parametres = await searchParams;

  const { where, orderBy, champ, sens } = requeteDepenses(parametres);

  const [total, aApprouver, aPayer] = await Promise.all([
    prisma.depense.count({ where }),
    prisma.depense.aggregate({ where: { statut: "SOUMISE" }, _sum: { montantTTC: true }, _count: true }),
    prisma.depense.aggregate({ where: { statut: "APPROUVEE" }, _sum: { montantTTC: true }, _count: true }),
  ]);

  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const [depenses, comptes] = await Promise.all([
    prisma.depense.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        tiers: { select: { raisonSociale: true } },
        collaborateur: { select: { nom: true, prenom: true } },
        projet: { select: { nom: true } },
      },
    }),
    peut(session, "mouvement.creer")
      ? prisma.compte.findMany({ where: { archiveLe: null, actif: true }, select: { id: true, libelle: true }, orderBy: { libelle: "asc" } })
      : Promise.resolve([]),
  ]);

  const simples = parametresSimples(parametres);
  const peutCreer = peut(session, "depense.creer");
  const peutValider = peut(session, "depense.valider");
  const peutPayer = peut(session, "mouvement.creer");

  return (
    <>
      <EnTetePage
        titre="Dépenses et notes de frais"
        description="Circuit d'approbation : saisie, approbation par une autre personne, puis paiement en trésorerie."
        fil={[{ libelle: "Finances" }, { libelle: "Dépenses" }]}
        actions={
          <>
            <BoutonExport entite="depenses" />
            {peutCreer && (
              <Link href="/finances/depenses/nouvelle">
                <Bouton>
                  <Plus className="size-4" aria-hidden />
                  Nouvelle dépense
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur
          libelle="À approuver"
          valeur={aApprouver._count}
          precision={formatMontant(aApprouver._sum.montantTTC ?? 0)}
          icone="ClipboardCheck"
          ton="attention"
        />
        <TuileIndicateur
          libelle="À payer"
          valeur={aPayer._count}
          precision={formatMontant(aPayer._sum.montantTTC ?? 0)}
          icone="Banknote"
          ton="info"
        />
      </div>

      <BarreFiltres>
        <ChampRecherche placeholder="Objet, numéro…" />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT[s]! }))} />
        <FiltreListe
          nom="categorie"
          libelle="Catégorie"
          options={CATEGORIES_DEPENSE.map((c) => ({ valeur: c, libelle: LIBELLE_CATEGORIE_DEPENSE[c]! }))}
        />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <CadreTableau>
        <Tableau>
          <TeteTableau>
            <tr>
              <CelluleTriable champ="numero" libelle="Pièce" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTete>Bénéficiaire</CelluleTete>
              <CelluleTriable champ="date" libelle="Date" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="statut" libelle="Statut" triActuel={champ} sensActuel={sens} parametres={simples} />
              <CelluleTriable champ="montantTTC" libelle="Montant" triActuel={champ} sensActuel={sens} parametres={simples} aligneADroite />
              <CelluleTete aligneADroite>Action</CelluleTete>
            </tr>
          </TeteTableau>
          <CorpsTableau>
            {depenses.length === 0 ? (
              <LigneVide colonnes={6}>
                <EtatVide
                  icone={<ReceiptText className="size-5" />}
                  titre={filtresActifs(parametres) ? "Aucune dépense ne correspond" : "Aucune dépense"}
                  description="Enregistrez les dépenses fournisseurs et les notes de frais à rembourser."
                  action={
                    peutCreer && !filtresActifs(parametres) ? (
                      <Link href="/finances/depenses/nouvelle">
                        <Bouton taille="sm">Créer la première dépense</Bouton>
                      </Link>
                    ) : undefined
                  }
                />
              </LigneVide>
            ) : (
              depenses.map((d) => {
                const beneficiaire =
                  d.tiers?.raisonSociale ??
                  (d.collaborateur ? `${d.collaborateur.prenom} ${d.collaborateur.nom}` : "—");
                return (
                  <LigneTableau key={d.id}>
                    <Cellule>
                      <span className="flex items-center gap-2">
                        <CodePiece>{d.numero}</CodePiece>
                        {d.type === "NOTE_FRAIS" && <Badge ton="neutre">Note de frais</Badge>}
                      </span>
                      <span className="mt-0.5 block max-w-xs truncate text-[12.5px] text-[var(--texte-doux)]">
                        {d.objet}
                        {d.projet ? ` · ${d.projet.nom}` : ""}
                      </span>
                    </Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{beneficiaire}</Cellule>
                    <Cellule className="text-[var(--texte-doux)]">{formatDate(d.date)}</Cellule>
                    <Cellule>
                      <BadgeStatut statut={d.statut} libelle={LIBELLE_STATUT[d.statut] ?? d.statut} />
                    </Cellule>
                    <Cellule aligneADroite className="font-medium">
                      {formatMontant(d.montantTTC, false)}
                    </Cellule>
                    <Cellule aligneADroite>
                      {(peutValider || peutPayer) && ["SOUMISE", "APPROUVEE"].includes(d.statut) ? (
                        <ActionsDepense
                          id={d.id}
                          statut={d.statut}
                          peutValider={peutValider}
                          peutPayer={peutPayer}
                          comptes={comptes}
                        />
                      ) : (
                        <span className="text-[12px] text-[var(--texte-faible)]">—</span>
                      )}
                    </Cellule>
                  </LigneTableau>
                );
              })
            )}
          </CorpsTableau>
        </Tableau>
        <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="dépense" />
      </CadreTableau>
    </>
  );
}
