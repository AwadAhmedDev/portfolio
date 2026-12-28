import { projets, type Projet } from "@/content/projets";

// Un projet réalisé en stage n'est pas compté comme projet client (décision d'Awad du 28/12/2026).
export const estStage = (p: Projet) => !!p.equipe?.startsWith("stage");
export const nbClientsEnLigne = (liste: Projet[] = projets) =>
  liste.filter((p) => p.site && p.badge === "Projet client" && !estStage(p)).length;

// Remplace {clients} dans les textes de content/pages.ts par la valeur calculée.
export const remplir = (texte: string) => texte.replaceAll("{clients}", String(nbClientsEnLigne()));
