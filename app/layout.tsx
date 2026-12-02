import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { accueil } from "@/content/pages";
import { themeScript } from "@/lib/theme-script";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

// Polices variables, alphabet latin, servies par le site (architecture.md §5, R3).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jb", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: accueil.titrePage,
  description: accueil.description,
  // <link rel="author"> vers la page À propos : les agents la trouvent même sans lire le français.
  authors: [{ name: accueil.titre, url: "/a-propos/" }],
  // Favicons figés dans public/ (logo d'Awad : « A » et chevron « > ») : SVG pour les navigateurs actuels, ICO pour les anciens, PNG pour iOS.
  // « ?v= » : à augmenter à chaque nouveau dessin, sinon les navigateurs gardent l'ancien favicon (cache de 7 jours).
  icons: {
    icon: [
      { url: "/favicon.svg?v=3", type: "image/svg+xml" },
      { url: "/favicon.ico?v=3", sizes: "32x32" },
    ],
    apple: "/apple-touch-icon.png?v=3",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a
          href="#contenu"
          className="sr-only-focusable fixed left-4 top-2 z-50 rounded-[10px] bg-primary px-4 py-3 font-semibold text-primary-foreground"
        >
          Aller au contenu
        </a>
        <Header />
        <main id="contenu" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
