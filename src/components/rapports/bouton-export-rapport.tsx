import { Download } from "lucide-react";

/**
 * Téléchargement CSV d'un rapport. Un simple lien vers la route d'export : le
 * `Content-Disposition: attachment` déclenche le téléchargement, donc aucun
 * JavaScript client n'est nécessaire.
 */
export function BoutonExportRapport({ rapport }: { rapport: string }) {
  return (
    <a
      href={`/api/rapports/${rapport}`}
      className="inline-flex h-9.5 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--bordure-forte)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--texte)] transition-colors hover:bg-[var(--surface-survol)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--anneau)]"
    >
      <Download className="size-4" aria-hidden />
      Exporter (CSV)
    </a>
  );
}
