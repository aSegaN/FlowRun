import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import { SCRIPT_THEME } from "@/components/theme";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--police-inter",
});

export const metadata: Metadata = {
  title: {
    default: "FlowRun — pilotage FLOW NRG",
    template: "%s · FlowRun",
  },
  description:
    "FlowRun — systeme de pilotage de FLOW NRG : referentiels, commercial, finances, projets, RH, QHSE et stocks.",
  applicationName: "FlowRun",
  icons: {
    icon: [{ url: "/marque/FlowNRG_favicon.ico" }],
    apple: [{ url: "/marque/FlowNRG_icone_navy_180.png" }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fa" },
    { media: "(prefers-color-scheme: dark)", color: "#070e1a" },
  ],
};

export default async function MiseEnPageRacine({ children }: { children: React.ReactNode }) {
  // Nonce CSP (AUD-010) posé par le middleware ; appliqué au script de thème.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Applique le theme avant la premiere peinture : pas de clignotement.
            `suppressHydrationWarning` : React ne resérialise pas l'attribut `nonce`
            côté client (sécurité), d'où un écart serveur/client attendu et bénin. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
