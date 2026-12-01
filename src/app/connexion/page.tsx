import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { lireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { FormulaireConnexion } from "./formulaire";
import { SymboleOnde } from "@/components/marque/logo";
import { SelecteurTheme } from "@/components/theme";

export const metadata: Metadata = { title: "Connexion" };

export default async function PageConnexion({
  searchParams,
}: {
  searchParams: Promise<{ motdepasse?: string }>;
}) {
  const session = await lireSession();
  if (session) redirect("/");

  const parametres = await searchParams;
  const societe = await prisma.societe.findUnique({ where: { id: "societe" } });

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Panneau de marque */}
      <aside className="fond-auth relative hidden flex-col justify-between p-12 lg:flex">
        <div className="relative z-10">
          <Image
            src="/marque/logo-blanc.png"
            alt="FLOW NRG"
            width={1200}
            height={300}
            priority
            className="h-9 w-auto"
          />
        </div>

        <div className="relative z-10 max-w-lg">
          <SymboleOnde className="mb-7 w-28 text-[var(--accent-vif)]" epaisseur={3} />
          <h1 className="text-[32px] leading-[1.15] font-semibold tracking-tight text-white">
            Un seul système pour piloter l&apos;entreprise.
          </h1>
          <p className="mt-4 text-[15px] leading-7 text-white/60">
            Référentiels, devis et factures, projets multisites, trésorerie, RH, QHSE et stocks —
            une saisie unique, des données reliées, une traçabilité complète.
          </p>
          <ul className="mt-8 space-y-2.5">
            {[
              "Proforma acceptée → commande → projet → PV → facture → encaissement",
              "Demande d'achat → approbation → commande → réception → paiement",
              "Chaque opération tracée, chaque numéro de pièce sans trou",
            ].map((ligne) => (
              <li key={ligne} className="flex items-start gap-3 text-[13.5px] leading-6 text-white/55">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent-vif)]" aria-hidden />
                {ligne}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-[11.5px] text-white/60">
          {societe?.nomCommercial ?? "FLOW NRG"}
          {societe?.ninea ? ` · NINEA ${societe.ninea}` : ""}
          {societe?.rccm ? ` · RCCM ${societe.rccm}` : ""}
        </p>
      </aside>

      {/* Panneau de connexion */}
      <main className="flex flex-col justify-center bg-[var(--fond)] px-6 py-12 sm:px-12">
        <div className="absolute top-5 right-5">
          <SelecteurTheme />
        </div>

        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Image
              src="/marque/logo-clair.png"
              alt="FLOW NRG"
              width={1200}
              height={300}
              priority
              className="h-8 w-auto dark:hidden"
            />
            <Image
              src="/marque/logo-blanc.png"
              alt="FLOW NRG"
              width={1200}
              height={300}
              priority
              className="hidden h-8 w-auto dark:block"
            />
          </div>

          <h2 className="text-[26px] leading-9 font-semibold tracking-tight text-[var(--texte)]">
            FlowRun
          </h2>
          <p className="mt-1 mb-7 text-[13.5px] text-[var(--texte-doux)]">
            Connectez-vous pour accéder au pilotage de l&apos;entreprise.
          </p>

          <FormulaireConnexion
            messageSucces={
              parametres.motdepasse === "change"
                ? "Mot de passe modifie. Reconnectez-vous avec le nouveau."
                : undefined
            }
          />

          <p className="mt-8 text-[12px] leading-5 text-[var(--texte-faible)]">
            Accès réservé aux collaborateurs autorisés. Les connexions, les échecs et les
            opérations sensibles sont enregistrés dans le journal d&apos;audit.
          </p>
        </div>
      </main>
    </div>
  );
}
