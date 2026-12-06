"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/autorisation";
import { marquerLue, marquerToutesLues } from "@/lib/notifications";

/** Marque UNE notification de l'utilisateur courant comme lue (scopée : anti-IDOR). */
export async function marquerNotificationLue(id: string): Promise<void> {
  const session = await exigerSession();
  await marquerLue(id, session.id);
  revalidatePath("/notifications");
}

/** Marque toutes les notifications de l'utilisateur courant comme lues. */
export async function marquerToutesNotificationsLues(): Promise<void> {
  const session = await exigerSession();
  await marquerToutesLues(session.id);
  revalidatePath("/notifications");
}
