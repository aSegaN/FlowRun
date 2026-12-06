import "server-only";

/**
 * Canal e-mail OPTIONNEL pour relayer les notifications importantes.
 *
 * Par défaut : **aucun envoi externe** (fonctionnement 100 % local). L'intention
 * d'envoi est simplement journalisée en console — utile en développement et sans
 * dépendance ni service payant.
 *
 * Pour activer l'envoi réel :
 *   1. `npm i nodemailer` (open-source, gratuit) ;
 *   2. définir `FLOWRUN_SMTP_URL` (ex. `smtp://user:pass@smtp.exemple.com:587`)
 *      et `FLOWRUN_EMAIL_FROM` (ex. `FlowRun <no-reply@flownrg.sn>`).
 * Le code tente alors un import dynamique de `nodemailer` ; s'il est absent, il
 * retombe proprement sur la journalisation (jamais d'erreur bloquante).
 */

export type MessageEmail = { to: string; sujet: string; texte: string };

export function emailConfigure(): boolean {
  return Boolean(process.env.FLOWRUN_SMTP_URL && process.env.FLOWRUN_EMAIL_FROM);
}

export async function envoyerEmail(message: MessageEmail): Promise<"envoye" | "journalise"> {
  if (!emailConfigure()) {
    console.info(`[email] (local, non envoyé) à ${message.to} — ${message.sujet}`);
    return "journalise";
  }
  try {
    // Import dynamique : nodemailer n'est pas une dépendance obligatoire.
    const mod = (await import(/* @vite-ignore */ "nodemailer").catch(() => null)) as
      | { createTransport: (url: string) => { sendMail: (o: Record<string, unknown>) => Promise<unknown> } }
      | null;
    if (!mod?.createTransport) {
      console.warn("[email] FLOWRUN_SMTP_URL défini mais `nodemailer` absent — envoi journalisé seulement.");
      return "journalise";
    }
    const transport = mod.createTransport(process.env.FLOWRUN_SMTP_URL!);
    await transport.sendMail({
      from: process.env.FLOWRUN_EMAIL_FROM,
      to: message.to,
      subject: message.sujet,
      text: message.texte,
    });
    return "envoye";
  } catch (e) {
    console.error("[email] envoi impossible (repli journalisation)", e);
    return "journalise";
  }
}

/** Formate et relaie une notification par e-mail (best-effort). */
export async function relayerEmailNotification(
  email: string,
  notif: { titre: string; message: string; lien?: string | null; niveau?: string },
): Promise<void> {
  const base = process.env.FLOWRUN_URL_PUBLIQUE ?? "";
  const lien = notif.lien ? `${base}${notif.lien}` : "";
  await envoyerEmail({
    to: email,
    sujet: `[FlowRun${notif.niveau === "CRITIQUE" ? " — CRITIQUE" : ""}] ${notif.titre}`,
    texte: `${notif.message}${lien ? `\n\nOuvrir : ${lien}` : ""}\n\n— FlowRun (notification automatique)`,
  });
}
