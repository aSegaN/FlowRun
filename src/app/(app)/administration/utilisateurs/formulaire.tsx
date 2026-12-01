"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Check, Copy, KeyRound } from "lucide-react";
import { Champ, Saisie, GrilleChamps, SectionFormulaire, Alerte, Etiquette } from "@/components/ui/champ";
import { Bouton, BoutonSoumettre } from "@/components/ui/bouton";
import { Carte, CorpsCarte, PiedCarte } from "@/components/ui/carte";
import { cn } from "@/lib/utils";
import type { EtatAction } from "../actions";

type Utilisateur = {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  fonction: string | null;
  actif: boolean;
  roles: { roleId: string }[];
};

const ETAT_INITIAL: EtatAction = {};

export function FormulaireUtilisateur({
  action,
  utilisateur,
  roles,
  peutAttribuerSuperAdmin,
  retourHref,
}: {
  action: (etat: EtatAction, donnees: FormData) => Promise<EtatAction>;
  utilisateur?: Utilisateur;
  roles: { id: string; code: string; libelle: string; description: string | null }[];
  peutAttribuerSuperAdmin: boolean;
  retourHref: string;
}) {
  const [etat, soumettre] = useActionState(action, ETAT_INITIAL);
  const [copie, setCopie] = React.useState(false);
  const rolesInitiaux = new Set(utilisateur?.roles.map((r) => r.roleId) ?? []);

  async function copier(texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      setCopie(false);
    }
  }

  return (
    <form action={soumettre} noValidate>
      <Carte>
        <CorpsCarte className="space-y-8">
          {etat.message && !etat.motDePasseProvisoire && (
            <Alerte ton={etat.ok ? "succes" : "danger"}>{etat.message}</Alerte>
          )}

          {etat.motDePasseProvisoire && (
            <Alerte ton="attention" titre="Mot de passe provisoire — affiche une seule fois">
              <p className="mb-2">
                Remettez-le en main propre. Le compte devra le changer a la premiere connexion.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded-[var(--radius-sm)] bg-[var(--surface)] px-3 py-2 font-mono text-[13px] text-[var(--texte)] select-all">
                  {etat.motDePasseProvisoire}
                </code>
                <Bouton
                  type="button"
                  variante="secondaire"
                  taille="sm"
                  onClick={() => copier(etat.motDePasseProvisoire!)}
                >
                  {copie ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copie ? "Copie" : "Copier"}
                </Bouton>
              </div>
            </Alerte>
          )}

          <SectionFormulaire titre="Identite du compte">
            <GrilleChamps>
              <Champ nom="prenom" libelle="Prenom" requis erreur={etat.erreurs?.prenom}>
                <Saisie defaultValue={utilisateur?.prenom} required />
              </Champ>
              <Champ nom="nom" libelle="Nom" requis erreur={etat.erreurs?.nom}>
                <Saisie defaultValue={utilisateur?.nom} required />
              </Champ>
              <Champ
                nom="email"
                libelle="Adresse e-mail"
                requis
                aide="Sert d'identifiant de connexion."
                erreur={etat.erreurs?.email}
              >
                <Saisie type="email" defaultValue={utilisateur?.email} required spellCheck={false} />
              </Champ>
              <Champ nom="telephone" libelle="Téléphone" erreur={etat.erreurs?.telephone}>
                <Saisie defaultValue={utilisateur?.telephone ?? ""} inputMode="tel" />
              </Champ>
              <Champ nom="fonction" libelle="Fonction" erreur={etat.erreurs?.fonction} pleineLargeur>
                <Saisie defaultValue={utilisateur?.fonction ?? ""} placeholder="Responsable administratif" />
              </Champ>
            </GrilleChamps>

            <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-[var(--bordure)] p-3 transition-colors hover:bg-[var(--surface-survol)] has-checked:border-[var(--accent)] has-checked:bg-[var(--accent-doux)]">
              <input
                type="checkbox"
                name="actif"
                defaultChecked={utilisateur?.actif ?? true}
                className="mt-0.5 size-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-[var(--texte)]">Compte actif</span>
                <span className="mt-0.5 block text-[12.5px] leading-5 text-[var(--texte-doux)]">
                  Decocher ferme immediatement toutes les sessions ouvertes et bloque la connexion.
                  Les données saisies et l&apos;historique sont conservés.
                </span>
              </span>
            </label>
            {etat.erreurs?.actif && (
              <p role="alert" className="text-[12px] font-medium text-[var(--danger-texte)]">
                {etat.erreurs.actif}
              </p>
            )}
          </SectionFormulaire>

          <SectionFormulaire
            titre="Rôles"
            description="Les permissions sont la somme de celles portees par les rôles attribues."
          >
            {etat.erreurs?.roles && (
              <p role="alert" className="text-[12px] font-medium text-[var(--danger-texte)]">
                {etat.erreurs.roles}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map((r) => {
                const bloque = r.code === "SUPER_ADMIN" && !peutAttribuerSuperAdmin;
                return (
                  <label
                    key={r.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-[var(--bordure)] p-3 transition-colors",
                      "hover:bg-[var(--surface-survol)] has-checked:border-[var(--accent)] has-checked:bg-[var(--accent-doux)]",
                      bloque && "pointer-events-none opacity-55",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="roles"
                      value={r.id}
                      defaultChecked={rolesInitiaux.has(r.id)}
                      disabled={bloque}
                      className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-medium text-[var(--texte)]">
                        {r.libelle}
                      </span>
                      {r.description && (
                        <span className="mt-0.5 block text-[12px] leading-5 text-[var(--texte-doux)]">
                          {r.description}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </SectionFormulaire>

          {!utilisateur && (
            <Alerte ton="info">
              <span className="flex items-start gap-2">
                <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Un mot de passe provisoire sera genere a la creation et affiche une seule fois.
                  FlowRun n&apos;envoie pas d&apos;e-mail : remettez-le a la personne concernee, qui
                  devra le changer a sa premiere connexion.
                </span>
              </span>
            </Alerte>
          )}
        </CorpsCarte>

        <PiedCarte>
          <Link href={retourHref}>
            <Bouton variante="secondaire" type="button">
              Retour
            </Bouton>
          </Link>
          <BoutonSoumettre>
            {utilisateur ? "Enregistrer les modifications" : "Créer le compte"}
          </BoutonSoumettre>
        </PiedCarte>
      </Carte>
    </form>
  );
}
