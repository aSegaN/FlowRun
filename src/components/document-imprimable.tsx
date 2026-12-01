import { formatMontant, formatNombre, formatDate } from "@/lib/utils";
import { LIBELLE_TYPE_PIECE, type TypePieceVente } from "@/lib/ventes";
import { BoutonImpression } from "./bouton-impression";

/**
 * Document commercial imprimable (devis, proforma, facture, avoir).
 *
 * Choix : pas de bibliothèque PDF. Une page HTML optimisée pour l'impression
 * (`@media print`), que l'utilisateur enregistre en PDF via le navigateur.
 * Zéro dépendance, fonctionne hors ligne, rendu fidèle et contrôlable — et le
 * document porte les mentions légales obligatoires (NINEA, RCCM, etc.).
 */

type Ligne = {
  id: string;
  designation: string;
  description: string | null;
  quantite: number;
  unite: string;
  prixUnitaire: number;
  remisePct: number;
  tauxTva: number;
  totalHT: number;
};

type Societe = {
  raisonSociale: string;
  nomCommercial: string;
  ninea: string | null;
  rccm: string | null;
  adresse: string | null;
  commune: string | null;
  region: string | null;
  telephone: string | null;
  email: string | null;
  assujettiTva: boolean;
  mentionFranchise: string;
  piedDePage: string | null;
};

type Client = {
  raisonSociale: string;
  ninea: string | null;
  adresse: string | null;
  ville: string | null;
  telephone: string | null;
};

type Piece = {
  numero: string;
  type: string;
  date: Date;
  dateValidite: Date | null;
  dateEcheance: Date | null;
  objet: string | null;
  conditions: string | null;
  contactNom: string | null;
  assujettiTva: boolean;
  totalHT: number;
  totalRemise: number;
  totalTva: number;
  totalTTC: number;
  lignes: Ligne[];
};

export function DocumentImprimable({
  piece,
  societe,
  client,
}: {
  piece: Piece;
  societe: Societe;
  client: Client;
}) {
  const titre = LIBELLE_TYPE_PIECE[piece.type as TypePieceVente]?.toUpperCase() ?? "DOCUMENT";
  const estFacture = piece.type === "FACTURE" || piece.type === "FACTURE_ACOMPTE";

  return (
    <div className="document-racine">
      {/* Barre d'actions, masquée à l'impression */}
      <div className="barre-actions sans-impression">
        <BoutonImpression />
      </div>

      <div className="feuille">
        {/* En-tête : émetteur + bloc document */}
        <header className="doc-entete">
          <div className="emetteur">
            <div className="marque">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="marque-logo"
                src="/marque/FlowNRG_logo_horizontal.webp"
                alt={societe.nomCommercial}
              />
            </div>
            <p className="emetteur-coord">
              {[societe.adresse, societe.commune, societe.region].filter(Boolean).join(", ")}
              {societe.telephone ? ` · Tél. ${societe.telephone}` : ""}
              {societe.email ? ` · ${societe.email}` : ""}
            </p>
            <p className="emetteur-legal">
              {societe.ninea ? `NINEA ${societe.ninea}` : ""}
              {societe.rccm ? ` · RCCM ${societe.rccm}` : ""}
            </p>
          </div>

          <div className="doc-bloc">
            <h1 className="doc-titre">{titre}</h1>
            <p className="doc-numero">{piece.numero}</p>
            <table className="doc-meta">
              <tbody>
                <tr>
                  <td>Date</td>
                  <td>{formatDate(piece.date)}</td>
                </tr>
                {piece.dateValidite && !estFacture && (
                  <tr>
                    <td>Validité</td>
                    <td>{formatDate(piece.dateValidite)}</td>
                  </tr>
                )}
                {piece.dateEcheance && estFacture && (
                  <tr>
                    <td>Échéance</td>
                    <td>{formatDate(piece.dateEcheance)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </header>

        {/* Destinataire */}
        <section className="destinataire">
          <p className="destinataire-label">
            {estFacture ? "Facturé à" : "À l'attention de"}
          </p>
          <p className="destinataire-nom">{client.raisonSociale}</p>
          <p className="destinataire-coord">
            {[client.adresse, client.ville].filter(Boolean).join(", ")}
            {client.ninea ? ` · NINEA ${client.ninea}` : ""}
          </p>
          {piece.contactNom && <p className="destinataire-coord">À l&apos;attention de {piece.contactNom}</p>}
        </section>

        {piece.objet && (
          <p className="doc-objet">
            <strong>Objet :</strong> {piece.objet}
          </p>
        )}

        {/* Lignes */}
        <table className="lignes">
          <thead>
            <tr>
              <th className="col-des">Désignation</th>
              <th className="col-num">Qté</th>
              <th className="col-unite">Unité</th>
              <th className="col-num">P.U. HT</th>
              {piece.totalRemise > 0 && <th className="col-num">Rem.</th>}
              {piece.assujettiTva && <th className="col-num">TVA</th>}
              <th className="col-num">Total HT</th>
            </tr>
          </thead>
          <tbody>
            {piece.lignes.map((l) => (
              <tr key={l.id}>
                <td className="col-des">
                  <span className="ligne-des">{l.designation}</span>
                  {l.description && <span className="ligne-desc">{l.description}</span>}
                </td>
                <td className="col-num">{formatNombre(l.quantite)}</td>
                <td className="col-unite">{l.unite}</td>
                <td className="col-num">{formatMontant(l.prixUnitaire, false)}</td>
                {piece.totalRemise > 0 && (
                  <td className="col-num">{l.remisePct > 0 ? `${formatNombre(l.remisePct)} %` : "—"}</td>
                )}
                {piece.assujettiTva && <td className="col-num">{formatNombre(l.tauxTva)} %</td>}
                <td className="col-num">{formatMontant(l.totalHT, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totaux */}
        <div className="totaux-zone">
          <table className="totaux">
            <tbody>
              <tr>
                <td>Total HT</td>
                <td>{formatMontant(piece.totalHT)}</td>
              </tr>
              {piece.totalRemise > 0 && (
                <tr>
                  <td>Remise</td>
                  <td>− {formatMontant(piece.totalRemise)}</td>
                </tr>
              )}
              {piece.assujettiTva && (
                <tr>
                  <td>TVA</td>
                  <td>{formatMontant(piece.totalTva)}</td>
                </tr>
              )}
              <tr className="total-ttc">
                <td>Total TTC</td>
                <td>{formatMontant(piece.totalTTC)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {piece.conditions && (
          <div className="conditions">
            <p className="conditions-titre">Conditions</p>
            <p className="conditions-texte">{piece.conditions}</p>
          </div>
        )}

        {/* Mention légale (CGU) et pied de page, collés en bas de la feuille. */}
        <div className="bas-feuille">
          {!piece.assujettiTva && (
            <p className="mention-tva">{societe.mentionFranchise}</p>
          )}
          <footer className="doc-pied">
            {societe.piedDePage ??
              `${societe.nomCommercial}${societe.ninea ? ` — NINEA ${societe.ninea}` : ""}${societe.rccm ? ` — RCCM ${societe.rccm}` : ""}`}
          </footer>
        </div>
      </div>

      <StylesDocument />
    </div>
  );
}

function StylesDocument() {
  return (
    <style>{`
      .document-racine { background: #525659; min-height: 100vh; padding: 24px 0 64px; }
      .barre-actions { max-width: 210mm; margin: 0 auto 16px; display: flex; justify-content: flex-end; padding: 0 8px; }
      .feuille {
        width: 210mm; min-height: 297mm; margin: 0 auto; background: #fff; color: #111827;
        padding: 18mm 16mm; box-shadow: 0 2px 20px rgba(0,0,0,.35);
        font-size: 10.5pt; line-height: 1.45; font-family: Inter, system-ui, sans-serif;
        display: flex; flex-direction: column;
      }
      .doc-entete { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0F2C49; padding-bottom: 14px; }
      .marque-logo { height: 46px; width: auto; max-width: 92mm; object-fit: contain; display: block; }
      .emetteur-coord { margin-top: 8px; font-size: 8.5pt; color: #4b5563; max-width: 92mm; }
      .emetteur-legal { margin-top: 2px; font-size: 8.5pt; color: #6b7280; }
      .doc-bloc { text-align: right; min-width: 56mm; }
      .doc-titre { font-size: 17pt; font-weight: 700; color: #0F2C49; letter-spacing: .02em; }
      .doc-numero { font-size: 11pt; font-weight: 600; color: #0795c4; margin-top: 2px; font-family: ui-monospace, monospace; }
      .doc-meta { margin-top: 10px; margin-left: auto; font-size: 9pt; }
      .doc-meta td { padding: 1px 0; }
      .doc-meta td:first-child { color: #6b7280; padding-right: 12px; text-align: left; }
      .doc-meta td:last-child { text-align: right; font-weight: 600; }
      .destinataire { margin-top: 18px; background: #f3f6fa; border-radius: 6px; padding: 12px 14px; }
      .destinataire-label { font-size: 8pt; text-transform: uppercase; letter-spacing: .08em; color: #6b7280; }
      .destinataire-nom { font-size: 12pt; font-weight: 600; color: #0F2C49; margin-top: 2px; }
      .destinataire-coord { font-size: 9pt; color: #4b5563; }
      .doc-objet { margin-top: 16px; font-size: 10pt; }
      .lignes { width: 100%; border-collapse: collapse; margin-top: 16px; }
      .lignes thead th { background: #0F2C49; color: #fff; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .04em; padding: 8px 10px; text-align: right; font-weight: 600; }
      .lignes thead th.col-des { text-align: left; }
      .lignes tbody td { padding: 8px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top; font-variant-numeric: tabular-nums; }
      .col-num { text-align: right; white-space: nowrap; }
      .col-unite { text-align: left; white-space: nowrap; padding-left: 14px !important; }
      .lignes thead th.col-unite { text-align: left; }
      .col-des { text-align: left; }
      .ligne-des { display: block; font-weight: 500; }
      .ligne-desc { display: block; font-size: 8.5pt; color: #6b7280; margin-top: 2px; }
      .totaux-zone { display: flex; justify-content: flex-end; margin-top: 14px; }
      .totaux { min-width: 72mm; font-variant-numeric: tabular-nums; }
      .totaux td { padding: 4px 10px; }
      .totaux td:first-child { color: #4b5563; }
      .totaux td:last-child { text-align: right; font-weight: 600; }
      .totaux .total-ttc td { border-top: 2px solid #0F2C49; font-size: 12pt; color: #0F2C49; font-weight: 700; padding-top: 7px; }
      .totaux .reste td { color: #9b2222; font-weight: 700; }
      .mention-tva { font-size: 8.5pt; font-style: italic; color: #4b5563; margin-bottom: 10px; }
      .conditions { margin-top: 22px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
      .conditions-titre { font-size: 8pt; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; }
      .conditions-texte { font-size: 9pt; color: #374151; white-space: pre-line; margin-top: 4px; }
      /* Bloc bas (mention CGU + pied) collé en bas de la feuille (margin-top auto dans le conteneur flex). */
      .bas-feuille { margin-top: auto; padding-top: 18px; }
      .doc-pied { border-top: 1px solid #e5e7eb; padding-top: 10px; font-size: 8pt; color: #9ca3af; text-align: center; }

      @media print {
        .document-racine { background: #fff; padding: 0; }
        /* La feuille occupe toute la hauteur de la page A4 : le pied reste en bas. */
        .feuille { width: auto; min-height: 100vh; margin: 0; box-shadow: none; padding: 12mm 10mm; }
        .sans-impression { display: none !important; }
        @page { size: A4; margin: 0; }
      }
    `}</style>
  );
}
