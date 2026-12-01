"use client";

import * as React from "react";
import { useActionState } from "react";
import { Upload, X } from "lucide-react";
import { Carte, EnTeteCarte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Champ, Saisie, Zone, Liste, GrilleChamps, Alerte } from "@/components/ui/champ";
import {
  CATEGORIES_DOCUMENT, LIBELLE_CATEGORIE_DOCUMENT,
  NIVEAUX_CONFIDENTIALITE, LIBELLE_CONFIDENTIALITE,
} from "@/lib/validation";
import { televerserDocument, type EtatAction } from "./actions";

const ETAT_INITIAL: EtatAction = {};

type Option = { id: string; libelle: string };

export function PanneauTeleversement({
  tiers,
  sites,
  projets,
  collaborateurs,
}: {
  tiers: Option[];
  sites: Option[];
  projets: Option[];
  collaborateurs: Option[];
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

  if (!ouvert) {
    return (
      <div className="mb-4 flex items-center justify-between gap-3">
        {etat.ok && etat.message ? (
          <Alerte ton="succes" className="flex-1">
            {etat.message}
          </Alerte>
        ) : (
          <span />
        )}
        <Bouton onClick={() => setOuvert(true)} className="shrink-0">
          <Upload className="size-4" aria-hidden />
          Téléverser un document
        </Bouton>
      </div>
    );
  }

  return (
    <Carte className="mb-4">
      <EnTeteCarte
        titre="Téléverser un document"
        description="PDF, images, bureautique et archives, jusqu'a 8 Mo. Le fichier est stocke hors du dossier public et n'est servi qu'après vérification des droits."
        action={
          <Bouton variante="fantome" taille="icone" aria-label="Fermer" onClick={() => setOuvert(false)}>
            <X className="size-4" />
          </Bouton>
        }
      />
      <form ref={formulaire} action={action}>
        <CorpsCarte className="space-y-5">
          {etat.message && !etat.ok && <Alerte ton="danger">{etat.message}</Alerte>}

          <Champ
            nom="fichier"
            libelle="Fichier"
            requis
            erreur={etat.erreurs?.fichier}
            aide="Formats admis : pdf, png, jpg, webp, heic, doc(x), xls(x), csv, txt, zip."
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

          <GrilleChamps>
            <Champ
              nom="nom"
              libelle="Nom du document"
              aide="Vide = nom du fichier."
              erreur={etat.erreurs?.nom}
            >
              <Saisie placeholder="Contrat de maintenance 2026" />
            </Champ>
            <Champ nom="categorie" libelle="Catégorie" erreur={etat.erreurs?.categorie}>
              <Liste defaultValue="AUTRE">
                {CATEGORIES_DOCUMENT.map((c) => (
                  <option key={c} value={c}>
                    {LIBELLE_CATEGORIE_DOCUMENT[c]}
                  </option>
                ))}
              </Liste>
            </Champ>
            <Champ
              nom="confidentialite"
              libelle="Confidentialite"
              aide="Niveaux de la charte FLOW NRG. C3 n'est ouvert qu'aux profils habilites."
              erreur={etat.erreurs?.confidentialite}
            >
              <Liste defaultValue="C1">
                {NIVEAUX_CONFIDENTIALITE.map((n) => (
                  <option key={n} value={n}>
                    {LIBELLE_CONFIDENTIALITE[n]}
                  </option>
                ))}
              </Liste>
            </Champ>
          </GrilleChamps>

          <div>
            <p className="mb-2 text-[13px] font-semibold tracking-wide text-[var(--texte-doux)] uppercase">
              Rattachement
            </p>
            <p className="mb-3 text-[12.5px] text-[var(--texte-faible)]">
              Un document rattache apparait directement sur la fiche concernee.
            </p>
            <GrilleChamps>
              <Champ nom="tiersId" libelle="Tiers">
                <Liste defaultValue="">
                  <option value="">— Aucun —</option>
                  {tiers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.libelle}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="siteId" libelle="Site">
                <Liste defaultValue="">
                  <option value="">— Aucun —</option>
                  {sites.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.libelle}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="projetId" libelle="Projet">
                <Liste defaultValue="">
                  <option value="">— Aucun —</option>
                  {projets.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.libelle}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ nom="collaborateurId" libelle="Collaborateur">
                <Liste defaultValue="">
                  <option value="">— Aucun —</option>
                  {collaborateurs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.libelle}
                    </option>
                  ))}
                </Liste>
              </Champ>
            </GrilleChamps>
          </div>

          <Champ nom="description" libelle="Description" erreur={etat.erreurs?.description}>
            <Zone rows={2} placeholder="Objet du document, période couverte, référence…" />
          </Champ>
        </CorpsCarte>

        <PiedCarte>
          <Bouton variante="secondaire" type="button" onClick={() => setOuvert(false)}>
            Annuler
          </Bouton>
          <BoutonSoumettre libelleEnCours="Téléversement…">Téléverser</BoutonSoumettre>
        </PiedCarte>
      </form>
    </Carte>
  );
}
