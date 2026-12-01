import { peut } from "@/lib/autorisation";
import type { UtilisateurSession } from "@/lib/session";
import { Onglets } from "@/components/onglets";

export function OngletsStocks({ actif, session }: { actif: string; session: UtilisateurSession }) {
  return (
    <Onglets
      actif={actif}
      onglets={[
        { cle: "apercu", libelle: "Aperçu", href: "/stocks" },
        { cle: "articles", libelle: "Articles", href: "/stocks/articles", visible: peut(session, "article.lire") },
        { cle: "mouvements", libelle: "Mouvements", href: "/stocks/mouvements", visible: peut(session, "mouvement_stock.lire") },
        { cle: "magasins", libelle: "Magasins", href: "/stocks/magasins", visible: peut(session, "article.lire") },
      ]}
    />
  );
}
