import { aPropos, accueil, contact, pageProjets } from "@/content/pages";
import { projets } from "@/content/projets";
import { liens, SITE_NOM } from "@/content/site";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

// llms.txt (llmstxt.org) : résumé du site en Markdown pour les agents. Sert aussi de version Markdown
// de l'accueil quand un agent envoie « Accept: text/markdown » (public/.htaccess). Textes repris de content/.
export function GET() {
  const md = `# ${SITE_NOM}

> ${accueil.description}

${accueil.presentation}

## Pages

- [Projets](${SITE_URL}/projets/): ${pageProjets.description}
- [À propos](${SITE_URL}/a-propos/): ${aPropos.description}
- [Contact](${SITE_URL}/contact/): ${contact.description} ${contact.moyens}
- [Mentions légales](${SITE_URL}/mentions-legales/)

## Projets

${projets.map((p) => `- [${p.nom}](${SITE_URL}/projets/${p.slug}/) (${[p.badge, p.equipe].filter(Boolean).join(", ")}): ${p.phrase}`).join("\n")}

## Missions freelance

${accueil.lieu}

${accueil.offres.liste.map((o) => `- ${o.titre}: ${o.solution} (${o.format})`).join("\n")}

## ${accueil.ia.titre}

${accueil.ia.niveaux.map((n) => `- ${n.niveau}, ${n.titre}: ${n.texte}`).join("\n")}

${accueil.ia.transparence}

## Ailleurs

- [LinkedIn](${liens.linkedin})
- [GitHub](${liens.github})
`;
  return new Response(md, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
