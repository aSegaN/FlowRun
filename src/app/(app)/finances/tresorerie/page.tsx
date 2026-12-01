import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { exigerPermission, peut } from "@/lib/autorisation";
import { soldesComptes } from "@/lib/tresorerie";
import { formatDate, formatMontant, formatMontantCompact } from "@/lib/utils";
import {
  LIBELLE_NATURE_MOUVEMENT, NATURES_MOUVEMENT, LIBELLE_MODE_PAIEMENT, LIBELLE_TYPE_COMPTE,
} from "@/lib/validation-ventes";
import {
  lirePage, calculerPagination, parametresSimples, filtresActifs, type ParametresListe,
} from "@/lib/liste";
import { requeteTresorerie } from "@/lib/exports/requetes";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Bouton } from "@/components/ui/bouton";
import { BoutonExport } from "@/components/bouton-export";
import { Badge } from "@/components/ui/badge";
import { Carte, EnTeteCarte } from "@/components/ui/carte";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, Cellule, LigneVide, Pagination,
} from "@/components/ui/tableau";
import { PanneauMouvement } from "./mouvement";

export const metadata: Metadata = { title: "Trésorerie" };
export const dynamic = "force-dynamic";

export default async function PageTresorerie({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  const session = await exigerPermission("mouvement.lire");
  const parametres = await searchParams;

  const { where, orderBy } = requeteTresorerie(parametres);

  const [comptes, total] = await Promise.all([
    soldesComptes(),
    prisma.mouvement.count({ where }),
  ]);

  const { pages, page, skip, take } = calculerPagination(total, lirePage(parametres));
  const mouvements = await prisma.mouvement.findMany({
    where,
    orderBy,
    skip,
    take,
    include: {
      compte: { select: { libelle: true } },
      tiers: { select: { raisonSociale: true } },
      pieceVente: { select: { id: true, numero: true } },
    },
  });

  const tresorerieTotale = comptes.reduce((s, c) => s + c.solde, 0);
  const simples = parametresSimples(parametres);
  const peutSaisir = peut(session, "mouvement.creer");

  const [refTiers, refProjets] = peutSaisir
    ? await Promise.all([
        prisma.tiers.findMany({ where: { archiveLe: null }, select: { id: true, raisonSociale: true }, orderBy: { raisonSociale: "asc" } }),
        prisma.projet.findMany({ where: { archiveLe: null }, select: { id: true, nom: true }, orderBy: { creeLe: "desc" } }),
      ])
    : [[], []];

  return (
    <>
      <EnTetePage
        titre="Trésorerie"
        description="Journal unique de tous les flux d'argent — la source des soldes et des encaissements. Une opération ne s'y saisit qu'une fois, reliée à sa pièce."
        fil={[{ libelle: "Finances" }, { libelle: "Trésorerie" }]}
        actions={
          <>
            <BoutonExport entite="tresorerie" />
            {peut(session, "compte.lire") && (
              <Link href="/finances/comptes">
                <Bouton variante="secondaire">Comptes</Bouton>
              </Link>
            )}
          </>
        }
      />

      {/* Soldes par compte */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Carte className="bg-[var(--primaire)] p-4 text-[var(--primaire-texte)]">
          <p className="text-[12.5px] font-medium opacity-80">Trésorerie totale</p>
          <p className="tabulaire mt-2 text-[26px] leading-8 font-semibold">
            {formatMontantCompact(tresorerieTotale)} <span className="text-[13px] opacity-70">F CFA</span>
          </p>
          <p className="mt-1 text-[12px] opacity-70">{comptes.length} compte{comptes.length > 1 ? "s" : ""}</p>
        </Carte>
        {comptes.slice(0, 3).map((c) => (
          <Carte key={c.id} className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-medium text-[var(--texte-doux)]">{c.libelle}</p>
              <Badge ton="neutre">{LIBELLE_TYPE_COMPTE[c.type]}</Badge>
            </div>
            <p className="tabulaire mt-2 text-[22px] leading-7 font-semibold text-[var(--texte)]">
              {formatMontantCompact(c.solde)} <span className="text-[12px] text-[var(--texte-doux)]">F CFA</span>
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--texte-faible)]">{c.code}</p>
          </Carte>
        ))}
      </div>

      {peutSaisir && (
        <PanneauMouvement
          comptes={comptes.map((c) => ({ id: c.id, libelle: c.libelle }))}
          tiers={refTiers}
          projets={refProjets}
        />
      )}

      {comptes.length === 0 ? (
        <Carte>
          <EnTeteCarte titre="Journal des mouvements" />
          <EtatVide
            icone={<Wallet className="size-5" />}
            titre="Aucun compte de trésorerie"
            description="Créez un compte (banque, caisse, mobile money) pour commencer à enregistrer les flux."
            action={
              peut(session, "compte.creer") ? (
                <Link href="/finances/comptes">
                  <Bouton taille="sm">Créer un compte</Bouton>
                </Link>
              ) : undefined
            }
          />
        </Carte>
      ) : (
        <>
          <BarreFiltres>
            <ChampRecherche placeholder="Libellé, numéro, référence…" />
            <FiltreListe
              nom="compte"
              libelle="Compte"
              options={comptes.map((c) => ({ valeur: c.id, libelle: c.libelle }))}
            />
            <FiltreListe
              nom="nature"
              libelle="Nature"
              options={NATURES_MOUVEMENT.map((n) => ({ valeur: n, libelle: LIBELLE_NATURE_MOUVEMENT[n]! }))}
            />
            <FiltreListe
              nom="sens"
              libelle="Sens"
              options={[{ valeur: "ENTREE", libelle: "Entrées" }, { valeur: "SORTIE", libelle: "Sorties" }]}
            />
            <BoutonReinitialiser actifs={filtresActifs(parametres)} />
          </BarreFiltres>

          <CadreTableau>
            <Tableau>
              <TeteTableau>
                <tr>
                  <CelluleTete>Date</CelluleTete>
                  <CelluleTete>Libellé</CelluleTete>
                  <CelluleTete>Compte</CelluleTete>
                  <CelluleTete>Nature</CelluleTete>
                  <CelluleTete aligneADroite>Montant</CelluleTete>
                </tr>
              </TeteTableau>
              <CorpsTableau>
                {mouvements.length === 0 ? (
                  <LigneVide colonnes={5}>
                    <EtatVide titre={filtresActifs(parametres) ? "Aucun mouvement ne correspond" : "Aucun mouvement"} />
                  </LigneVide>
                ) : (
                  mouvements.map((m) => (
                    <LigneTableau key={m.id} className={m.annuleLe ? "opacity-50" : undefined}>
                      <Cellule className="whitespace-nowrap text-[var(--texte-doux)]">{formatDate(m.date)}</Cellule>
                      <Cellule>
                        <span className="flex items-center gap-2">
                          <span className="text-[13px] text-[var(--texte)]">{m.libelle}</span>
                          {m.annuleLe && <Badge ton="danger">Annulé</Badge>}
                        </span>
                        <span className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[var(--texte-faible)]">
                          <CodePiece>{m.numero}</CodePiece>
                          {m.pieceVente && (
                            <Link href={`/commercial/factures/${m.pieceVente.id}`} className="hover:text-[var(--accent)]">
                              {m.pieceVente.numero}
                            </Link>
                          )}
                          {m.reference && <span>· {m.reference}</span>}
                        </span>
                      </Cellule>
                      <Cellule className="text-[var(--texte-doux)]">{m.compte.libelle}</Cellule>
                      <Cellule className="text-[12.5px] text-[var(--texte-doux)]">
                        {LIBELLE_NATURE_MOUVEMENT[m.nature] ?? m.nature}
                      </Cellule>
                      <Cellule aligneADroite>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            m.sens === "ENTREE" ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]"
                          } ${m.annuleLe ? "line-through" : ""}`}
                        >
                          {m.sens === "ENTREE" ? (
                            <ArrowDownLeft className="size-3.5" aria-hidden />
                          ) : (
                            <ArrowUpRight className="size-3.5" aria-hidden />
                          )}
                          {m.sens === "ENTREE" ? "+" : "−"}
                          {formatMontant(m.montant, false)}
                        </span>
                      </Cellule>
                    </LigneTableau>
                  ))
                )}
              </CorpsTableau>
            </Tableau>
            <Pagination page={page} pages={pages} total={total} parametres={simples} libelleElement="mouvement" />
          </CadreTableau>
        </>
      )}
    </>
  );
}
