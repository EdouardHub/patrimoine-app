import type { Metadata, Viewport } from "next";
import { Special_Gothic, Special_Gothic_Expanded_One } from "next/font/google";
import { URL_SITE } from "@/lib/site";
import "./globals.css";

// Une seule famille en trois chasses : étroite (légendes du tapis), normale
// (texte), très large (titres et chiffres).
const texte = Special_Gothic({
  variable: "--font-texte",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  adjustFontFallback: false,
});

const large = Special_Gothic_Expanded_One({
  variable: "--font-large",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  adjustFontFallback: false,
});

// NOTE: nom du produit provisoire ("Mes biens"), le vrai nom sera choisi plus tard
const TITRE = "Mes biens — Le suivi de votre patrimoine locatif";
const DESCRIPTION =
  "Valeur, capital restant dû, loyers pointés, dépenses et échéances de vos biens locatifs : parkings, garages, box, appartements nus et meublés. Le relevé pour la déclaration en découle.";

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

export const viewport: Viewport = { themeColor: "#0b5d4b" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      // Le défilement doux reste aux ancres : d'une page à l'autre, Next arrive en haut d'un coup.
      data-scroll-behavior="smooth"
      className={`${texte.variable} ${large.variable} antialiased`}
    >
      <body className="tapis flex min-h-dvh flex-col">
        {children}
      </body>
    </html>
  );
}
