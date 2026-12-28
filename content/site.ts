// Éléments communs (docs/contenus.md §0) et liens externes connus (docs/design.md §9).

export const SITE_NOM = "Awad Dev";
// Nom du site « Awad Dev » et « Awad » à côté du logo (décision d'Awad du 26/11/2026). Le nom complet ne reste que dans
// les mentions légales (éditeur et destinataire des données), où la loi l'exige.
export const LOGO_NOM = "Awad";

export const nav = [
  { href: "/", label: "Accueil" },
  { href: "/projets/", label: "Projets" },
  { href: "/a-propos/", label: "À propos" },
  { href: "/contact/", label: "Contact" },
] as const;

// Bouton principal du site, ici et non dans pages.ts : le menu mobile l'importe sans charger tous les textes (budget JS).
export const CTA = "Cadrer une mission";

export const liens = {
  linkedin: "https://www.linkedin.com/in/awad-dev",
  github: "https://github.com/AwadAhmedDev",
  codePortfolio: "https://github.com/AwadAhmedDev/portfolio",
} as const;

// Pied de page (design.md §4.2, refait à la demande d'Awad le 23/11/2026) : intitulés des colonnes et lien de retour.
export const piedDePage = {
  navigation: "Navigation",
  reseaux: "Me retrouver",
  haut: "Retour en haut",
};
