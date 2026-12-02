import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

// Fichier texte écrit à la main : MetadataRoute.Robots ne sait pas produire la ligne Content-Signal
// (contentsignals.org ; choix d'Awad du 02/12/2026 : recherche et réponses d'IA oui, entraînement non).
export function GET() {
  const txt = `User-Agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /contact.php
Disallow: /_app/

Sitemap: ${SITE_URL}/sitemap.xml
`;
  return new Response(txt, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
