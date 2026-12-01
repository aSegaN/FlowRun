import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigerPermission } from "@/lib/autorisation";
import { prisma } from "@/lib/prisma";
import { LIBELLE_AVIS, LIBELLE_GRAVITE, LIBELLE_STATUT_PV } from "@/lib/operations";
import { formatDate } from "@/lib/utils";
import { BoutonImpression } from "@/components/bouton-impression";

export const metadata: Metadata = { title: "Impression du PV", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PageImpressionPv({ params }: { params: Promise<{ id: string }> }) {
  await exigerPermission("pv_reception.lire");
  const { id } = await params;

  const [pv, societe] = await Promise.all([
    prisma.pvReception.findUnique({
      where: { id },
      include: {
        projet: { select: { nom: true, code: true, client: { select: { raisonSociale: true } } } },
        sites: { include: { site: { select: { nom: true, code: true, ville: true } } } },
        reserves: { include: { site: { select: { nom: true } } }, orderBy: { creeLe: "asc" } },
      },
    }),
    prisma.societe.findUnique({ where: { id: "societe" } }),
  ]);
  if (!pv) notFound();

  return (
    <div className="document-racine">
      <div className="barre-actions sans-impression">
        <BoutonImpression />
      </div>
      <div className="feuille">
        <header className="pv-entete">
          <div>
            <span className="marque-nom">{societe?.nomCommercial ?? "FLOW NRG"}</span>
            <p className="legal">
              {societe?.ninea ? `NINEA ${societe.ninea}` : ""}{societe?.rccm ? ` · RCCM ${societe.rccm}` : ""}
            </p>
          </div>
          <div className="pv-bloc">
            <h1>PROCÈS-VERBAL DE RÉCEPTION</h1>
            <p className="pv-numero">{pv.numero}</p>
            <p className="pv-date">Date : {formatDate(pv.date)} · Statut : {LIBELLE_STATUT_PV[pv.statut]}</p>
          </div>
        </header>

        <section className="pv-contexte">
          <p><strong>Projet :</strong> {pv.projet.nom} ({pv.projet.code})</p>
          {pv.projet.client && <p><strong>Client :</strong> {pv.projet.client.raisonSociale}</p>}
          {pv.objet && <p><strong>Objet :</strong> {pv.objet}</p>}
        </section>

        <h2>Sites réceptionnés</h2>
        <table className="pv-table">
          <thead>
            <tr><th>Site</th><th>Localisation</th><th className="droite">Avis</th></tr>
          </thead>
          <tbody>
            {pv.sites.map((s) => (
              <tr key={s.id}>
                <td>{s.site.nom} <span className="code">{s.site.code}</span></td>
                <td>{s.site.ville ?? "—"}</td>
                <td className="droite">{LIBELLE_AVIS[s.avis]}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>Réserves</h2>
        {pv.reserves.length === 0 ? (
          <p className="vide">Aucune réserve — réception conforme.</p>
        ) : (
          <table className="pv-table">
            <thead>
              <tr><th>Réserve</th><th>Site</th><th>Gravité</th><th className="droite">État</th></tr>
            </thead>
            <tbody>
              {pv.reserves.map((r) => (
                <tr key={r.id}>
                  <td>{r.libelle}</td>
                  <td>{r.site?.nom ?? "Général"}</td>
                  <td>{LIBELLE_GRAVITE[r.gravite]}</td>
                  <td className="droite">{r.statut === "LEVEE" ? `Levée le ${formatDate(r.dateLevee)}` : "Ouverte"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {pv.observations && (
          <>
            <h2>Observations</h2>
            <p className="pv-obs">{pv.observations}</p>
          </>
        )}

        <div className="signatures">
          <div className="sig">
            <p className="sig-label">Pour le client</p>
            <p className="sig-nom">{pv.signataireClient ?? "—"}</p>
            <div className="sig-ligne" />
          </div>
          <div className="sig">
            <p className="sig-label">Pour {societe?.nomCommercial ?? "FLOW NRG"}</p>
            <p className="sig-nom">{pv.signataireEntreprise ?? "—"}</p>
            <div className="sig-ligne" />
          </div>
        </div>

        <footer className="doc-pied">
          {societe?.piedDePage ?? `${societe?.nomCommercial ?? "FLOW NRG"}${societe?.ninea ? ` — NINEA ${societe.ninea}` : ""}`}
        </footer>
      </div>

      <style>{`
        .document-racine { background: #525659; min-height: 100vh; padding: 24px 0 64px; }
        .barre-actions { max-width: 210mm; margin: 0 auto 16px; display: flex; justify-content: flex-end; padding: 0 8px; }
        .feuille { width: 210mm; min-height: 297mm; margin: 0 auto; background: #fff; color: #111827; padding: 18mm 16mm; box-shadow: 0 2px 20px rgba(0,0,0,.35); font-size: 10.5pt; line-height: 1.5; font-family: Inter, system-ui, sans-serif; }
        .pv-entete { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0F2C49; padding-bottom: 14px; }
        .marque-nom { font-size: 18pt; font-weight: 700; color: #0F2C49; }
        .legal { font-size: 8.5pt; color: #6b7280; margin-top: 4px; }
        .pv-bloc { text-align: right; }
        .pv-bloc h1 { font-size: 14pt; font-weight: 700; color: #0F2C49; }
        .pv-numero { font-family: ui-monospace, monospace; color: #0795c4; font-weight: 600; margin-top: 2px; }
        .pv-date { font-size: 9pt; color: #6b7280; margin-top: 4px; }
        .pv-contexte { margin-top: 16px; background: #f3f6fa; border-radius: 6px; padding: 12px 14px; }
        .pv-contexte p { margin: 2px 0; }
        h2 { font-size: 11pt; font-weight: 600; color: #0F2C49; margin-top: 20px; margin-bottom: 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
        .pv-table { width: 100%; border-collapse: collapse; }
        .pv-table th { background: #0F2C49; color: #fff; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .04em; padding: 7px 10px; text-align: left; }
        .pv-table td { padding: 7px 10px; border-bottom: 1px solid #e5e7eb; }
        .droite { text-align: right; }
        .code { color: #9ca3af; font-family: ui-monospace, monospace; font-size: 8.5pt; }
        .vide { color: #6b7280; font-style: italic; }
        .pv-obs { white-space: pre-line; color: #374151; }
        .signatures { display: flex; gap: 40px; margin-top: 40px; }
        .sig { flex: 1; }
        .sig-label { font-size: 8pt; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; }
        .sig-nom { font-weight: 600; margin-top: 2px; }
        .sig-ligne { margin-top: 36px; border-top: 1px solid #9ca3af; }
        .doc-pied { margin-top: 36px; border-top: 1px solid #e5e7eb; padding-top: 10px; font-size: 8pt; color: #9ca3af; text-align: center; }
        @media print {
          .document-racine { background: #fff; padding: 0; }
          .feuille { width: auto; min-height: auto; margin: 0; box-shadow: none; padding: 12mm 10mm; }
          .sans-impression { display: none !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>
    </div>
  );
}
