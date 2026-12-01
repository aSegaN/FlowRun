"use client";

import * as React from "react";
import { useActionState } from "react";
import { Upload, X, Archive, ArchiveRestore } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/divers";
import { formatDate } from "@/lib/utils";
import {
  CATEGORIES_DOCUMENT, LIBELLE_CATEGORIE_DOCUMENT,
  NIVEAUX_CONFIDENTIALITE, LIBELLE_CONFIDENTIALITE,
} from "@/lib/validation";
import { televerserDocument, type EtatAction } from "@/app/(app)/documents/actions";
import { archiverPieceDossier } from "../actions";

const ETAT_INITIAL: EtatAction = {};

type Piece = {
  id: string;
  nom: string;
  categorie: string;
  confidentialite: string;
  creeLe: Date;
  archiveLe: Date | null;
};

export function PanneauDossierDocuments({
  collaborateurId,
  pieces,
  peutAjouter,
  peutArchiver,
}: {
  collaborateurId: string;
  pieces: Piece[];
  peutAjouter: boolean;
  peutArchiver: boolean;
}) {
  const [ouvert, setOuvert] = React.useState(false);
  const [etat, action] = useActionState(televerserDocument, ETAT_INITIAL);
  const formulaire = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (etat.ok) {
      formulaire.current?.reset();
      setOuvert(false);
    }
  }, [etat.ok]);

  return (
    <Carte>
      <EnTeteCarte
        titre="Pièces du dossier"
        description="Contrat, pièce d'identité, diplômes, attestations… stockés hors du dossier public."
        action={peutAjouter ? (
          <Bouton variante="secondaire" taille="sm" onClick={() => setOuvert((o) => !o)}>
            {ouvert ? <X className="size-3.5" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
            {ouvert ? "Fermer" : "Ajouter"}
          </Bouton>
        ) : undefined}
      />

      {etat.ok && etat.message && (
        <div className="px-5 pt-4">
          <Alerte ton="succes">{etat.message}</Alerte>
        </div>
      )}

      {ouvert && peutAjouter && (
        <form ref={formulaire} action={action} className="border-b border-[var(--bordure)] bg-[var(--surface-douce)] px-5 py-4">
          <input type="hidden" name="collaborateurId" value={collaborateurId} />
          {etat.message && !etat.ok && <Alerte ton="danger" className="mb-3">{etat.message}</Alerte>}

          <Champ
            nom="fichier"
            libelle="Fichier"
            requis
            erreur={etat.erreurs?.fichier}
            aide="pdf, png, jpg, webp, heic, doc(x), xls(x), csv, txt, zip — 8 Mo max."
          >
            <input
              id="fichier"
              name="fichier"
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
              className="w-full rounded-[var(--radius-md)] border border-[var(--bordure-forte)] bg-[var(--surface)] p-2 text-[13px] text-[var(--texte)] file:mr-3 file:rounded-[var(--radius-sm)] file:border-0 file:bg-[var(--primaire)] file:px-3 file:py-1.5 file:text-[12.5px] file:font-medium file:text-[var(--primaire-texte)]"
            />
          </Champ>

          <GrilleChamps className="mt-4">
            <Champ nom="nom" libelle="Nom" aide="Vide = nom du fichier." erreur={etat.erreurs?.nom}>
              <Saisie placeholder="Contrat de travail" />
            </Champ>
            <Champ nom="categorie" libelle="Catégorie" erreur={etat.erreurs?.categorie}>
              <Liste name="categorie" defaultValue="CONTRAT">
                {CATEGORIES_DOCUMENT.map((c) => (
                  <option key={c} value={c}>{LIBELLE_CATEGORIE_DOCUMENT[c]}</option>
                ))}
              </Liste>
            </Champ>
            <Champ
              nom="confidentialite"
              libelle="Confidentialité"
              aide="Le dossier RH est confidentiel par défaut (C2)."
              erreur={etat.erreurs?.confidentialite}
            >
              <Liste name="confidentialite" defaultValue="C2">
                {NIVEAUX_CONFIDENTIALITE.map((n) => (
                  <option key={n} value={n}>{LIBELLE_CONFIDENTIALITE[n]}</option>
                ))}
              </Liste>
            </Champ>
          </GrilleChamps>

          <div className="mt-4 flex justify-end">
            <BoutonSoumettre taille="sm" libelleEnCours="Téléversement…">Ajouter au dossier</BoutonSoumettre>
          </div>
        </form>
      )}

      {pieces.length === 0 ? (
        <CorpsCarte>
          <EtatVide titre="Aucune pièce" description="Ajoutez le contrat, la pièce d'identité et les justificatifs de l'employé." />
        </CorpsCarte>
      ) : (
        <ul className="divide-y divide-[var(--bordure)]">
          {pieces.map((p) => {
            const archive = p.archiveLe !== null;
            return (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <a
                    href={`/api/documents/${p.id}`}
                    className="block truncate text-[13.5px] font-medium text-[var(--accent)] hover:underline"
                  >
                    {p.nom}
                  </a>
                  <span className="block text-[12px] text-[var(--texte-faible)]">
                    {LIBELLE_CATEGORIE_DOCUMENT[p.categorie] ?? p.categorie} · {p.confidentialite} · {formatDate(p.creeLe)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {archive && <Badge ton="neutre">Archivée</Badge>}
                  {peutArchiver && (
                    <form action={archiverPieceDossier.bind(null, p.id, collaborateurId)}>
                      <Bouton
                        type="submit"
                        variante="fantome"
                        taille="icone"
                        aria-label={archive ? "Restaurer" : "Archiver"}
                        className="text-[var(--texte-faible)] hover:text-[var(--texte)]"
                      >
                        {archive ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
                      </Bouton>
                    </form>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Carte>
  );
}
