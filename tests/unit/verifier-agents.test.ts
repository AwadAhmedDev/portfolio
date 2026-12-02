import { describe, expect, it } from "vitest";
// @ts-expect-error script Node sans types
import { verifier as verifierJs } from "../../scripts/verifier-agents.mjs";

const verifier = verifierJs as (base: string, requete: unknown) => Promise<string[]>;

const BASE = "https://awadahmed.fr";
const MD = "# Awad Dev\n\n- [À propos](https://awadahmed.fr/a-propos/)\n- [Contact](https://awadahmed.fr/contact/)\n";
// Faux serveur qui suit les règles attendues du .htaccess ; `defaut` simule une règle cassée.
function serveur(
  defaut?: "markdown-partout" | "sans-vary" | "html-seulement" | "lastmod" | "link-echappe" | "llms-texte",
) {
  // « link-echappe » : antislashs renvoyés tels quels, comme le serveur de Hostinger le 02/12/2026.
  const LINK = defaut === "link-echappe" ? '</llms.txt>; rel=\\"alternate\\"' : "</llms.txt>; rel=alternate";
  let appelsLlms = 0;
  return async (adresse: string, init: { headers: { Accept: string } }) => {
    const url = new URL(adresse);
    const accept = init.headers.Accept;
    const rep = (statut: number, corps: string, entetes: Record<string, string>) =>
      new Response(statut === 301 ? null : corps, { status: statut, headers: entetes });
    if (url.protocol === "http:") return rep(301, "", { Location: `https://${url.host}${url.pathname}` });
    if (url.hostname.startsWith("www.")) return rep(301, "", { Location: `https://awadahmed.fr${url.pathname}` });
    const accueil = url.pathname === "/" || url.pathname === "/index.html";
    const veutMd = accept.includes("text/markdown") && defaut !== "html-seulement";
    const vary = defaut === "sans-vary" ? "Accept-Encoding" : "Accept-Encoding, Accept";
    if ((accueil || defaut === "markdown-partout") && veutMd && url.pathname !== "/llms.txt")
      return rep(200, MD, { "Content-Type": "text/markdown;charset=utf-8", Vary: vary, Link: LINK });
    if (accueil) return rep(200, "<html></html>", { "Content-Type": "text/html", Vary: vary, Link: LINK });
    switch (url.pathname) {
      case "/llms.txt":
        // « llms-texte » : une réponse sur deux en text/plain sans charset, comme constaté en ligne.
        appelsLlms++;
        return rep(200, MD, {
          "Content-Type":
            defaut === "llms-texte" && appelsLlms % 2 === 0 ? "text/plain" : "text/markdown; charset=utf-8",
        });
      case "/robots.txt":
        return rep(
          200,
          "User-Agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\n\nSitemap: https://awadahmed.fr/sitemap.xml\n",
          { "Content-Type": "text/plain; charset=utf-8" },
        );
      case "/sitemap.xml":
        return rep(200, defaut === "lastmod" ? "<url><lastmod>2026</lastmod></url>" : "<url></url>", {});
      case "/webmcp.js":
        return rep(200, "", { "Content-Type": "text/javascript" });
      default:
        return rep(200, "<html></html>", { "Content-Type": "text/html" });
    }
  };
}

describe("contrôle des règles « agents » (verifier-agents.mjs)", () => {
  it("serveur conforme : aucune erreur", async () => {
    expect(await verifier(BASE, serveur())).toEqual([]);
  });

  it("Markdown servi sur une autre page que l'accueil : détecté", async () => {
    const erreurs = await verifier(BASE, serveur("markdown-partout"));
    expect(erreurs.some((e) => e.startsWith("/projets/"))).toBe(true);
  });

  it("Vary sans Accept, Markdown absent, ou dates <lastmod> : détectés", async () => {
    expect((await verifier(BASE, serveur("sans-vary"))).some((e) => e.includes("Vary"))).toBe(true);
    expect((await verifier(BASE, serveur("html-seulement"))).some((e) => e.includes("(Markdown) : type"))).toBe(true);
    expect((await verifier(BASE, serveur("lastmod"))).some((e) => e.startsWith("/sitemap.xml"))).toBe(true);
  });

  it("en-tête Link avec antislashs, ou llms.txt parfois sans type Markdown UTF-8 : détectés", async () => {
    const link = await verifier(BASE, serveur("link-echappe"));
    expect(link.filter((e) => e.includes("Link")).length).toBe(3);
    const llms = await verifier(BASE, serveur("llms-texte"));
    expect(llms.some((e) => e.startsWith("/llms.txt") && e.includes("« text/plain »"))).toBe(true);
  });
});
