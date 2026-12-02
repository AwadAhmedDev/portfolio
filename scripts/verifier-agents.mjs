// Contrôle HTTP des règles « agents » du .htaccess (architecture.md §6.3) : Markdown de l'accueil selon l'en-tête Accept,
// en-têtes Link et Vary, llms.txt, robots.txt, sitemap, WebMCP, et redirections HTTPS / sans www.
// Ces règles ne s'exécutent que sur le serveur : à lancer sur le site en ligne (job « deployer » de ci.yml).
// Usage : node scripts/verifier-agents.mjs https://awadahmed.fr — sortie 1 si une vérification échoue.

const HTML = "text/html,application/xhtml+xml,*/*;q=0.8";
const MD = "text/markdown";

export async function verifier(base, requete = fetch) {
  const erreurs = [];
  const verif = (ok, message) => ok || erreurs.push(message);
  const get = async (chemin, accept = HTML, origine = base) => {
    const r = await requete(origine + chemin, { headers: { Accept: accept }, redirect: "manual" });
    const h = (n) => r.headers.get(n) ?? "";
    return {
      statut: r.status,
      type: h("content-type"),
      link: h("link"),
      vary: h("vary"),
      lieu: h("location"),
      corps: await r.text(),
    };
  };
  const varyAccept = (r) => /(^|,)\s*accept\s*(,|$)/i.test(r.vary);
  // Valeur exacte : un « \" » renvoyé tel quel par le serveur (constaté le 02/12/2026) rend l'en-tête invalide.
  const linkMd = (r) =>
    /^<\/llms\.txt>;\s*rel=(alternate|"alternate")(;\s*type="text\/markdown")?$/i.test(r.link.trim());
  const typeMd = (type) => /^text\/markdown\s*;\s*charset=utf-8$/i.test(type.trim());

  // Accueil en HTML (navigateur) : page normale, version Markdown annoncée.
  const html = await get("/");
  verif(html.statut === 200, `/ (HTML) : statut ${html.statut}`);
  verif(/^text\/html/i.test(html.type), `/ (HTML) : type « ${html.type} »`);
  verif(/<html/i.test(html.corps), "/ (HTML) : pas de balise <html>");
  verif(linkMd(html), `/ (HTML) : en-tête Link absent ou faux (« ${html.link} »)`);
  verif(varyAccept(html), `/ (HTML) : Vary sans Accept (« ${html.vary} »)`);

  // Accueil demandé en Markdown (agent), aussi par /index.html.
  for (const chemin of ["/", "/index.html"]) {
    const md = await get(chemin, MD);
    verif(md.statut === 200, `${chemin} (Markdown) : statut ${md.statut}`);
    verif(typeMd(md.type), `${chemin} (Markdown) : type « ${md.type} »`);
    verif(md.corps.startsWith("# Awad Dev") && !/<html/i.test(md.corps), `${chemin} (Markdown) : contenu inattendu`);
    verif(md.corps.includes("/a-propos/") && md.corps.includes("/contact/"), `${chemin} (Markdown) : liens manquants`);
    verif(varyAccept(md), `${chemin} (Markdown) : Vary sans Accept (« ${md.vary} »)`);
    verif(linkMd(md), `${chemin} (Markdown) : en-tête Link absent ou faux (« ${md.link} »)`);
  }

  // Les autres pages restent en HTML, même si un agent demande du Markdown, et n'annoncent rien.
  for (const chemin of ["/projets/", "/a-propos/", "/contact/", "/mentions-legales/"]) {
    const p = await get(chemin, MD);
    verif(p.statut === 200 && /^text\/html/i.test(p.type), `${chemin} (Markdown demandé) : ${p.statut} « ${p.type} »`);
    verif(!p.link.includes("llms.txt"), `${chemin} : en-tête Link inattendu`);
  }

  // Plusieurs requêtes, avec des Accept différents : le type a déjà alterné d'une requête à l'autre (02/12/2026).
  for (const accept of [MD, "*/*", "text/plain", MD]) {
    const llms = await get("/llms.txt", accept);
    verif(llms.statut === 200 && typeMd(llms.type), `/llms.txt (${accept}) : ${llms.statut} « ${llms.type} »`);
    verif(llms.corps.startsWith("# Awad Dev"), `/llms.txt (${accept}) : contenu inattendu`);
  }

  const robots = await get("/robots.txt", "text/plain");
  verif(
    robots.corps.includes("Content-Signal: search=yes, ai-input=yes, ai-train=no"),
    "/robots.txt : Content-Signal absent",
  );
  verif(/^Sitemap: https?:\/\/\S+\/sitemap\.xml$/m.test(robots.corps), "/robots.txt : ligne Sitemap absente");

  const plan = await get("/sitemap.xml", "application/xml");
  verif(plan.statut === 200 && !plan.corps.includes("<lastmod>"), "/sitemap.xml : absent ou avec des dates <lastmod>");

  const outil = await get("/webmcp.js", "*/*");
  verif(outil.statut === 200 && /javascript/i.test(outil.type), `/webmcp.js : ${outil.statut} « ${outil.type} »`);

  // Les redirections passent avant la réponse Markdown : HTTP → HTTPS, www → sans www.
  const url = new URL(base);
  const http = await get("/", MD, `http://${url.host}`);
  verif(
    http.statut === 301 && http.lieu.startsWith("https://"),
    `http:// (Markdown) : ${http.statut} vers « ${http.lieu} »`,
  );
  if (!url.hostname.startsWith("www.")) {
    const www = await get("/", MD, `https://www.${url.host}`);
    verif(
      www.statut === 301 && www.lieu === `https://${url.host}/`,
      `www (Markdown) : ${www.statut} vers « ${www.lieu} »`,
    );
  }
  return erreurs;
}

if (process.argv[1]?.endsWith("verifier-agents.mjs")) {
  const base = (process.argv[2] ?? process.env.SITE_URL ?? "").replace(/\/$/, "");
  if (!base) {
    console.error("Adresse du site manquante : node scripts/verifier-agents.mjs https://exemple.fr");
    process.exit(1);
  }
  const erreurs = await verifier(base);
  for (const e of erreurs) console.error(`ERREUR ${e}`);
  console.log(erreurs.length ? `${erreurs.length} vérification(s) en échec.` : "Règles « agents » vérifiées.");
  process.exit(erreurs.length ? 1 : 0);
}
