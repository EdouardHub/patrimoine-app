import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { URL_SITE } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// NOTE: nom du produit provisoire ("Mes biens"), le vrai nom sera choisi plus tard
const TITRE = "Mes biens — Suivi et optimisation fiscale de vos biens locatifs";
const DESCRIPTION =
  "Suivez la rentabilité, le cash-flow et la fiscalité de vos biens locatifs, bien par bien : parkings, garages, box, appartements nus et meublés (LMNP). Simulateur sans compte, checklist des leviers et comparateur micro / réel, sources officielles à l'appui.";

export const metadata: Metadata = {
  // metadataBase : rend absolues les URLs des images de partage (OG/Twitter),
  // générées automatiquement depuis app/opengraph-image.png et twitter-image.png.
  // Le domaine vient de lib/site.ts, partagé avec le sitemap et le robots.txt.
  metadataBase: new URL(URL_SITE),
  applicationName: "Mes biens",
  title: TITRE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "Mes biens",
    url: "/",
    title: TITRE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITRE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
