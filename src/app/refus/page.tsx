import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { lireSession } from "@/lib/session";
import { tracer } from "@/lib/audit";
import { MODULES, RESSOURCES, LIBELLE_ACTION, type Action } from "@/lib/catalogue";
import { Bouton } from "@/components/ui/bouton";

export const metadata: Metadata = { title: "Acces refuse" };

export default async function PageRefus({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; m?: string }>;
}) {
  const { p, m } = await searchParams;
  const session = await lireSession();

  let explication = "Vous n'avez pas les droits necessaires pour ouvrir cette page.";

  if (m) {
    const moduleDef = MODULES.find((x) => x.code === m);
    explication = `Le module « ${moduleDef?.libelle ?? m} » est desactive, ou il a ete restreint pour votre profil.`;
  } else if (p) {
    const [ressourceCode, actionCode] = p.split(".");
    const ressource = RESSOURCES.find((r) => r.code === ressourceCode);
    const action = LIBELLE_ACTION[actionCode as Action];
    explication = ressource
      ? `Votre profil ne porte pas la permission « ${action ?? actionCode} — ${ressource.libelle} ».`
      : `Votre profil ne porte pas la permission « ${p} ».`;
  }

  if (session) {
    await tracer({
      action: "ACCES_REFUSE",
      entite: m ? "Module" : "Permission",
      entiteId: m ?? p ?? null,
      session,
      resume: explication,
    });
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--fond)] px-6">
      <div className="carte w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-[var(--attention-fond)] text-[var(--attention-texte)]">
          <ShieldAlert className="size-6" aria-hidden />
        </div>
        <h1 className="text-xl font-semibold text-[var(--texte)]">Accès refuse</h1>
        <p className="mt-2 text-[13.5px] leading-6 text-[var(--texte-doux)]">{explication}</p>
        <p className="mt-3 text-[12.5px] leading-5 text-[var(--texte-faible)]">
          Si cet acces vous est necessaire, demandez-le a un administrateur. La tentative a ete
          enregistrée dans le journal d&apos;audit.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/">
            <Bouton variante="primaire">Retour au tableau de bord</Bouton>
          </Link>
        </div>
      </div>
    </main>
  );
}
