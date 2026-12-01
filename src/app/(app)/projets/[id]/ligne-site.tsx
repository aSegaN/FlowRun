"use client";

import * as React from "react";
import Link from "next/link";
import { LIBELLE_TYPE_SITE } from "@/lib/validation";
import { BadgeStatut } from "@/components/ui/badge";
import { Liste } from "@/components/ui/champ";
import { changerStatutSite } from "../actions";

const STATUTS = [
  { valeur: "A_PLANIFIER", libelle: "A planifier" },
  { valeur: "EN_COURS", libelle: "En cours" },
  { valeur: "REALISE", libelle: "Realise" },
  { valeur: "RECEPTIONNE", libelle: "Receptionne" },
  { valeur: "RESERVE", libelle: "Reserve levee attendue" },
];

export function LigneSite({
  projetSiteId,
  projetId,
  site,
  statut,
  modifiable,
}: {
  projetSiteId: string;
  projetId: string;
  site: { id: string; nom: string; code: string; ville: string | null; type: string };
  statut: string;
  modifiable: boolean;
}) {
  const formulaire = React.useRef<HTMLFormElement>(null);

  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <Link href={`/sites/${site.id}`} className="group min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-[var(--texte)] group-hover:text-[var(--accent)]">
          {site.nom}
        </span>
        <span className="block truncate text-[12px] text-[var(--texte-faible)]">
          {[site.code, site.ville, LIBELLE_TYPE_SITE[site.type]].filter(Boolean).join(" · ")}
        </span>
      </Link>

      {modifiable ? (
        <form ref={formulaire} action={changerStatutSite.bind(null, projetSiteId, projetId)}>
          <Liste
            name="statut"
            defaultValue={statut}
            aria-label={`Statut du site ${site.nom}`}
            onChange={() => formulaire.current?.requestSubmit()}
            className="h-8 text-[12.5px]"
          >
            {STATUTS.map((s) => (
              <option key={s.valeur} value={s.valeur}>
                {s.libelle}
              </option>
            ))}
          </Liste>
        </form>
      ) : (
        <BadgeStatut
          statut={statut}
          libelle={STATUTS.find((s) => s.valeur === statut)?.libelle ?? statut}
        />
      )}
    </li>
  );
}
