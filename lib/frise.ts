import { aPropos } from "@/content/pages";

export type EtapeFrise =
  | { genre: "etape" | "formation"; date: string; dateDebut: string; titre: string }
  | { genre: "projets"; date: string; dateDebut: string; projets: (typeof aPropos.parcours)[number]["projets"] };

// Frise de la page À propos : formations, titre professionnel, stage et projets, triés par `dateDebut` (AAAA-MM,
// qui se compare comme du texte). `date` reste le texte affiché. Tri stable : à date égale, l'ordre des données est gardé.
export function frise(): EtapeFrise[] {
  const etapes: EtapeFrise[] = [
    ...aPropos.chronologie.map((f) => ({ genre: "etape" as const, ...f })),
    {
      genre: "formation",
      date: aPropos.formation.dates,
      dateDebut: aPropos.formation.dateDebut,
      titre: aPropos.formation.titre,
    },
    ...aPropos.parcours.map((p) => ({ genre: "projets" as const, ...p })),
  ];
  return etapes.sort((a, b) => a.dateDebut.localeCompare(b.dateDebut));
}
