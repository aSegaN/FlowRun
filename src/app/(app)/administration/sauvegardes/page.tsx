import type { Metadata } from "next";
import { DatabaseBackup } from "lucide-react";
import { exigerPermission, peut } from "@/lib/autorisation";
import { listerSauvegardes, dossierSauvegardes, cheminBaseCourante, formatOctets } from "@/lib/sauvegarde";
import { formatDateHeure } from "@/lib/utils";
import { EnTetePage, EtatVide, CodePiece } from "@/components/ui/divers";
import { Carte, EnTeteCarte, CorpsCarte } from "@/components/ui/carte";
import { Alerte } from "@/components/ui/champ";
import {
  CadreTableau, Tableau, TeteTableau, CorpsTableau, LigneTableau,
  CelluleTete, Cellule, LigneVide,
} from "@/components/ui/tableau";
import { PanneauSauvegarde, PanneauRestauration } from "./panneau";

export const metadata: Metadata = { title: "Sauvegardes" };
export const dynamic = "force-dynamic";

export default async function PageSauvegardes() {
  const session = await exigerPermission("sauvegarde.lire");
  const administrable = peut(session, "sauvegarde.administrer");

  const sauvegardes = await listerSauvegardes();
  const dossier = dossierSauvegardes();
  const base = cheminBaseCourante();

  return (
    <div className="mx-auto max-w-4xl">
      <EnTetePage
        titre="Sauvegarde et restauration"
        description="La base de travail vit sur le disque local ; les sauvegardes sont ecrites dans Google Drive, qui assure la copie hors machine."
        fil={[{ libelle: "Administration" }, { libelle: "Sauvegardes" }]}
      />

      <Alerte ton="info" className="mb-4">
        <p className="mb-1.5">
          <strong>Pourquoi la base n&apos;est pas dans Drive.</strong> Un fichier SQLite ouvert et
          synchronise en continu peut être corrompu par la synchronisation. La base de travail est
          donc hors Drive, et seules les sauvegardes — des fichiers fermes et coherents — y sont
          deposees.
        </p>
        <p className="font-mono text-[11.5px] break-all">
          Base : {base}
          <br />
          Sauvegardes : {dossier}
        </p>
      </Alerte>

      <div className="space-y-4">
        {administrable && <PanneauSauvegarde />}

        <Carte>
          <EnTeteCarte
            titre={`Sauvegardes disponibles (${sauvegardes.length})`}
            description="Triees de la plus recente a la plus ancienne."
          />
          {sauvegardes.length === 0 ? (
            <CorpsCarte>
              <EtatVide
                icone={<DatabaseBackup className="size-5" />}
                titre="Aucune sauvegarde"
                description="Créez une premiere sauvegarde pour disposer d'un point de retour."
              />
            </CorpsCarte>
          ) : (
            <CadreTableau className="rounded-none border-0 shadow-none">
              <Tableau>
                <TeteTableau>
                  <tr>
                    <CelluleTete>Fichier</CelluleTete>
                    <CelluleTete>Date</CelluleTete>
                    <CelluleTete aligneADroite>Taille</CelluleTete>
                  </tr>
                </TeteTableau>
                <CorpsTableau>
                  {sauvegardes.length === 0 ? (
                    <LigneVide colonnes={3}>—</LigneVide>
                  ) : (
                    sauvegardes.map((s) => (
                      <LigneTableau key={s.nom}>
                        <Cellule>
                          <CodePiece>{s.nom}</CodePiece>
                        </Cellule>
                        <Cellule className="text-[var(--texte-doux)]">{formatDateHeure(s.creeLe)}</Cellule>
                        <Cellule aligneADroite className="text-[var(--texte-doux)]">
                          {formatOctets(s.octets)}
                        </Cellule>
                      </LigneTableau>
                    ))
                  )}
                </CorpsTableau>
              </Tableau>
            </CadreTableau>
          )}
        </Carte>

        {administrable && (
          <PanneauRestauration
            sauvegardes={sauvegardes.map((s) => ({
              nom: s.nom,
              libelle: `${s.nom} — ${formatDateHeure(s.creeLe)} (${formatOctets(s.octets)})`,
            }))}
          />
        )}
      </div>

      <p className="mt-6 text-[12px] leading-5 text-[var(--texte-faible)]">
        Sauvegarde en ligne de commande : <code className="font-mono">npm run sauvegarde</code>.
        Cette commande produit le même fichier que le bouton ci-dessus et peut être planifiée.
      </p>
    </div>
  );
}
