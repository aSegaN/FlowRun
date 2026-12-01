import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigerPermission } from "@/lib/autorisation";
import { nomsCollaborateurs } from "@/lib/noms";
import { STATUTS_OT, LIBELLE_STATUT_OT } from "@/lib/operations";
import { filtresActifs, type ParametresListe } from "@/lib/liste";
import { requeteOrdresTravail } from "@/lib/exports/requetes";
import { EnTetePage } from "@/components/ui/divers";
import { BoutonExport } from "@/components/bouton-export";
import { TuileIndicateur } from "@/components/ui/tuile";
import { BarreFiltres, ChampRecherche, FiltreListe, BoutonReinitialiser } from "@/components/ui/filtres";
import { ListeOT } from "@/components/liste-ot";

export const metadata: Metadata = { title: "Ordres de travail" };
export const dynamic = "force-dynamic";

export default async function PageOrdresTravail({ searchParams }: { searchParams: Promise<ParametresListe> }) {
  await exigerPermission("ordre_travail.lire");
  const parametres = await searchParams;

  const { where } = requeteOrdresTravail(parametres);

  const [ots, enCours, aPlanifier] = await Promise.all([
    prisma.ordreTravail.findMany({
      where, orderBy: { creeLe: "desc" }, take: 100,
      include: { site: { select: { nom: true } }, projet: { select: { nom: true } } },
    }),
    prisma.ordreTravail.count({ where: { statut: "EN_COURS" } }),
    prisma.ordreTravail.count({ where: { statut: "PLANIFIE" } }),
  ]);

  const noms = await nomsCollaborateurs(ots.map((o) => o.responsableId));

  return (
    <>
      <EnTetePage
        titre="Ordres de travail"
        description="Toutes les interventions terrain, tous projets confondus. Créez-en depuis la fiche d'un projet."
        fil={[{ libelle: "Ordres de travail" }]}
        actions={<BoutonExport entite="ordres-travail" />}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TuileIndicateur libelle="À planifier / démarrer" valeur={aPlanifier} icone="CalendarClock" ton="attention" />
        <TuileIndicateur libelle="En cours" valeur={enCours} icone="Wrench" ton="info" />
      </div>

      <BarreFiltres>
        <ChampRecherche placeholder="Numéro, objet, projet…" />
        <FiltreListe nom="statut" libelle="Statut" options={STATUTS_OT.map((s) => ({ valeur: s, libelle: LIBELLE_STATUT_OT[s]! }))} />
        <BoutonReinitialiser actifs={filtresActifs(parametres)} />
      </BarreFiltres>

      <ListeOT
        avecProjet
        ots={ots.map((o) => ({
          id: o.id, numero: o.numero, objet: o.objet, statut: o.statut,
          datePlanifiee: o.datePlanifiee, dateRealisation: o.dateRealisation,
          projetNom: o.projet.nom, siteNom: o.site?.nom ?? null,
          responsableNom: o.responsableId ? (noms.get(o.responsableId) ?? null) : null,
        }))}
      />
    </>
  );
}
