"use client";

import { Printer } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";

/** Déclenche la boîte d'impression du navigateur (→ enregistrer en PDF). */
export function BoutonImpression() {
  return (
    <Bouton type="button" onClick={() => window.print()}>
      <Printer className="size-3.5" aria-hidden />
      Imprimer / enregistrer en PDF
    </Bouton>
  );
}
