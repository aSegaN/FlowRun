"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Champ, Saisie, Zone, Liste, GrilleChamps, SectionFormulaire, Alerte, Etiquette } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { FAMILLES, LIBELLE_FAMILLE, STATUTS_PROJET, LIBELLE_STATUT_PROJET } from "@/lib/validation";
import { formatMontant, cn, normaliser } from "@/lib/utils";
import type { EtatAction } from "./actions";

type Projet = {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  clientId: string | null;
  famille: string;
  statut: string;
  dateDebut: Date | null;
  dateFinPrevue: Date | null;
  dateFinReelle: Date | null;
  budgetVente: number;
  budgetCout: number;
  avancement: number;
  responsableId: string | null;
  notes: string | null;
  sites: { siteId: string }[];
};

const ETAT_INITIAL: EtatAction = {};

function pourChampDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

export function FormulaireProjet({
  action,
  projet,
  clients,
  sites,
  responsables,
  prochainCode,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  projet?: Projet;
  clients: { id: string; raisonSociale: string; code: string }[];
  sites: { id: string; nom: string; code: string; ville: string | null; clientId: string | null }[];
  responsables: { id: string; nom: string; prenom: string }[];
  prochainCode?: string;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const [vente, setVente] = React.useState(projet?.budgetVente ?? 0);
  const [cout, setCout] = React.useState(projet?.budgetCout ?? 0);
  const [avancement, setAvancement] = React.useState(projet?.avancement ?? 0);
  const [recherche, setRecherche] = React.useState("");
  const [clientId, setClientId] = React.useState(projet?.clientId ?? "");
  const [choisis, setChoisis] = React.useState<Set<string>>(
    new Set(projet?.sites.map((s) => s.siteId) ?? []),
  );

  const marge = vente - cout;
  const tauxMarge = vente > 0 ? Math.round((marge / vente) * 100) : 0;

  // Les sites du client selectionne remontent en tete : c'est le cas courant.
  const sitesTries = React.useMemo(() => {
    const terme = normaliser(recherche);
    return sites
      .filter(
        (s) =>
          !terme ||
          normaliser(s.nom).includes(terme) ||
          normaliser(s.code).includes(terme) ||
          normaliser(s.ville ?? "").includes(terme),
      )
      .sort((a, b) => {
        const aClient = clientId && a.clientId === clientId ? 0 : 1;
        const bClient = clientId && b.clientId === clientId ? 0 : 1;
        if (aClient !== bClient) return aClient - bClient;
        return a.nom.localeCompare(b.nom, "fr");
      });
  }, [sites, recherche, clientId]);

  function basculerSite(id: string) {
    setChoisis((actuels) => {
      const suivants = new Set(actuels);
      if (suivants.has(id)) suivants.delete(id);
      else suivants.add(id);
      return suivants;
    });
  }

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && <Alerte ton="danger">{etat.message}</Alerte>}

          <SectionFormulaire titre="Identification">
            <GrilleChamps>
              <Champ nom="nom" libelle="Nom du projet" requis erreur={etat.erreurs?.nom} pleineLargeur>
                <Saisie
                  defaultValue={projet?.nom}
                  required
                  placeholder="Maintenance preventive parc énergie 2026"
                />
              </Champ>
              <Champ
                nom="clientId"
                libelle="Client"
                erreur={etat.erreurs?.clientId}
                aide={projet ? undefined : `Code du projet attribue a l'enregistrement : ${prochainCode ?? "PRJ-2026-0001"}.`}
              >
                <Liste value={clientId} onChange={(e) => setClientId(e.target.value)}>
                  <option value="">— Interne / sans client —</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.raisonSociale} ({c.code})
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="famille" libelle="Metier" erreur={etat.erreurs?.famille}>
                <Liste defaultValue={projet?.famille ?? "AUTRE"}>
                  {FAMILLES.map((f) => (
                    <option key={f} value={f}>
                      {LIBELLE_FAMILLE[f]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="description" libelle="Objet du projet" erreur={etat.erreurs?.description} pleineLargeur>
                <Zone
                  defaultValue={projet?.description ?? ""}
                  rows={3}
                  placeholder="Périmètre, livrables attendus, conditions particulieres…"
                />
              </Champ>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Planification"
            description="Un projet en cours doit porter une date de début ; un projet livré ou clôturé, une date de fin réelle et 100 % d'avancement."
          >
            <GrilleChamps>
              <Champ nom="statut" libelle="Statut" erreur={etat.erreurs?.statut}>
                <Liste defaultValue={projet?.statut ?? "BROUILLON"}>
                  {STATUTS_PROJET.map((s) => (
                    <option key={s} value={s}>
                      {LIBELLE_STATUT_PROJET[s]}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="responsableId" libelle="Responsable" erreur={etat.erreurs?.responsableId}>
                <Liste defaultValue={projet?.responsableId ?? ""}>
                  <option value="">— Non designe —</option>
                  {responsables.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.prenom} {r.nom}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="dateDebut" libelle="Date de debut" erreur={etat.erreurs?.dateDebut}>
                <Saisie type="date" defaultValue={pourChampDate(projet?.dateDebut)} />
              </Champ>
              <Champ nom="dateFinPrevue" libelle="Fin prévue" erreur={etat.erreurs?.dateFinPrevue}>
                <Saisie type="date" defaultValue={pourChampDate(projet?.dateFinPrevue)} />
              </Champ>
              <Champ nom="dateFinReelle" libelle="Fin réelle" erreur={etat.erreurs?.dateFinReelle}>
                <Saisie type="date" defaultValue={pourChampDate(projet?.dateFinReelle)} />
              </Champ>

              <div className="space-y-1.5">
                <Etiquette htmlFor="avancement">Avancement — {avancement} %</Etiquette>
                <input
                  id="avancement"
                  name="avancement"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={avancement}
                  onChange={(e) => setAvancement(Number(e.target.value))}
                  className="h-9.5 w-full accent-[var(--accent)]"
                />
                {etat.erreurs?.avancement && (
                  <p role="alert" className="text-[12px] font-medium text-[var(--danger-texte)]">
                    {etat.erreurs.avancement}
                  </p>
                )}
              </div>
            </GrilleChamps>
          </SectionFormulaire>

          <SectionFormulaire
            titre="Budget prévisionnel"
            description="Produit attendu et coûts prévus. Les montants réels viendront de la facturation et des dépenses."
          >
            <GrilleChamps>
              <Champ nom="budgetVente" libelle="Produit attendu HT (F CFA)" erreur={etat.erreurs?.budgetVente}>
                <Saisie
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={projet?.budgetVente ?? 0}
                  onChange={(e) => setVente(Number(e.target.value) || 0)}
                  inputMode="numeric"
                />
              </Champ>
              <Champ nom="budgetCout" libelle="Coûts prévus (F CFA)" erreur={etat.erreurs?.budgetCout}>
                <Saisie
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={projet?.budgetCout ?? 0}
                  onChange={(e) => setCout(Number(e.target.value) || 0)}
                  inputMode="numeric"
                />
              </Champ>
            </GrilleChamps>
            <div className="rounded-[var(--radius-md)] bg-[var(--surface-douce)] px-4 py-3">
              <p className="text-[12.5px] text-[var(--texte-doux)]">
                Marge previsionnelle :{" "}
                <span
                  className={cn(
                    "font-semibold",
                    marge >= 0 ? "text-[var(--succes-texte)]" : "text-[var(--danger-texte)]",
                  )}
                >
                  {formatMontant(marge)}
                </span>
                {vente > 0 && <span className="text-[var(--texte-faible)]"> · {tauxMarge} % du produit</span>}
              </p>
            </div>
          </SectionFormulaire>

          <SectionFormulaire
            titre={`Sites d'intervention (${choisis.size} selectionne${choisis.size > 1 ? "s" : ""})`}
            description="Chaque site retenu obtient sa propre ligne d'avancement et pourra porter un bon de livraison et un PV de réception."
          >
            <div className="relative max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--texte-faible)]"
                aria-hidden
              />
              <Saisie
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Filtrer les sites…"
                aria-label="Filtrer les sites"
                className="pl-9"
              />
            </div>

            {sites.length === 0 ? (
              <p className="text-[13px] text-[var(--texte-doux)]">
                Aucun site n&apos;est encore reference.{" "}
                <Link href="/sites/nouveau" className="text-[var(--accent)] hover:underline">
                  Créez-en un
                </Link>{" "}
                pour pouvoir le rattacher.
              </p>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--bordure)] p-2">
                {sitesTries.map((s) => {
                  const actif = choisis.has(s.id);
                  const duClient = clientId && s.clientId === clientId;
                  return (
                    <label
                      key={s.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 transition-colors",
                        actif ? "bg-[var(--accent-doux)]" : "hover:bg-[var(--surface-survol)]",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="sites"
                        value={s.id}
                        checked={actif}
                        onChange={() => basculerSite(s.id)}
                        className="size-4 shrink-0 accent-[var(--accent)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-[var(--texte)]">
                          {s.nom}
                        </span>
                        <span className="block truncate text-[11.5px] text-[var(--texte-faible)]">
                          {[s.code, s.ville].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {duClient && (
                        <span className="shrink-0 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--accent)]">
                          Site du client
                        </span>
                      )}
                    </label>
                  );
                })}
                {sitesTries.length === 0 && (
                  <p className="px-3 py-4 text-center text-[13px] text-[var(--texte-faible)]">
                    Aucun site ne correspond a « {recherche} ».
                  </p>
                )}
              </div>
            )}
          </SectionFormulaire>

          <SectionFormulaire titre="Notes internes">
            <Champ nom="notes" libelle="Notes" erreur={etat.erreurs?.notes}>
              <Zone defaultValue={projet?.notes ?? ""} rows={3} />
            </Champ>
          </SectionFormulaire>
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Annuler
            </Bouton>
          </Link>
          <BoutonSoumettre>{projet ? "Enregistrer les modifications" : "Créer le projet"}</BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
