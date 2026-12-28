import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as pages from "@/content/pages";
import { projets } from "@/content/projets";
import * as site from "@/content/site";
import { frise } from "@/lib/frise";
import { nbClientsEnLigne, remplir } from "@/lib/stats";

describe("chiffres officiels (design.md §7.1)", () => {
  // Chaque fiche affiche ses propres tests ; aucun total n'est affiché sur le site (28/12/2026).
  it("tests distincts de chaque projet", () => {
    const distincts = projets.map((p) => [
      p.slug,
      (p.tests.unitaires ?? 0) + (p.tests.integration ?? 0) + (p.tests.scenariosE2E ?? 0),
    ]);
    expect(Object.fromEntries(distincts)).toEqual({
      repatek: 17,
      "i-make-my-world": 45,
      "plateforme-editoriale": 16,
      emateriel: 63,
      solidays: 24,
      "template-nextjs": 20,
    });
  });
  it("2 projets clients en ligne (stage non compté), repris dans les textes", () => {
    expect(nbClientsEnLigne()).toBe(2);
    expect(remplir("{clients} projets")).toBe("2 projets");
    expect(remplir(JSON.stringify([pages.accueil, pages.aPropos]))).not.toMatch(/\{\w+\}/);
  });
});

describe("projets (sitemap.md, décisions A2, C9, C10)", () => {
  it("6 slugs, dans l'ordre A2, uniques et sans accent", () => {
    const slugs = projets.map((p) => p.slug);
    expect(slugs).toEqual([
      "repatek",
      "i-make-my-world",
      "plateforme-editoriale",
      "template-nextjs",
      "emateriel",
      "solidays",
    ]);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it("I Make My World n'a pas de lien vers le code, mais une mention", () => {
    const p = projets.find((x) => x.slug === "i-make-my-world")!;
    expect(p.code).toBeUndefined();
    expect(p.mentionCode).toBeTruthy();
  });
  it("le template n'a pas de site, mais la mention et le schéma", () => {
    const p = projets.find((x) => x.slug === "template-nextjs")!;
    expect(p.site).toBeUndefined();
    expect(p.mentionSite).toBe("Pas de site en ligne");
    expect(p.schema).toBe(true);
  });
  it("Solidays affiche toujours l'équipe de 3", () => {
    const p = projets.find((x) => x.slug === "solidays")!;
    expect(p.mentionHaut).toContain("équipe de 3");
  });
  it("5 technologies au plus sur chaque carte", () => {
    for (const p of projets) expect(p.techCarte.length).toBeLessThanOrEqual(5);
  });
});

// Faits confirmés par Awad le 28/11/2026 et vérifiés dans les dépôts quand c'était possible.
describe("faits des missions (28/11/2026)", () => {
  const projet = (slug: string) => projets.find((x) => x.slug === slug)!;
  it("I Make My World : stage chez ACCORTEM, développeur seul, jamais présenté comme une démonstration", () => {
    const p = projet("i-make-my-world");
    expect(p.badge).toBe("Projet client");
    expect(p.equipe).toBe("stage chez ACCORTEM");
    expect(p.monRole.texte).toContain("seul développeur");
    expect(JSON.stringify(p)).not.toMatch(/démonstration/i);
    expect(p.leProjet).toContain("transféré sur l'hébergement du client");
  });
  it("Talo-Same est nommé et son nom de domaine n'est pas annoncé comme acheté", () => {
    const p = projet("plateforme-editoriale");
    expect(p.nom).toBe("Talo-Same");
    expect(p.monRole.texte).toContain("seul développeur");
    expect(p.leProjet).toContain("adresse provisoire");
  });
  it("eMatériel : 63 tests d'intégration, comptés comme tels", () => {
    expect(projet("emateriel").tests).toEqual({ integration: 63 });
  });
  it("À propos : titre professionnel obtenu et frise dans l'ordre chronologique", () => {
    expect(pages.aPropos.formation.titre).toContain("obtenu en 2026");
    expect(pages.aPropos.chronologie.map((f) => f.date)).toEqual(["2024", "2025", "février 2026 – mai 2026"]);
  });
  it("stage chez ACCORTEM : mois et années seulement, distinct du début du projet", () => {
    const stage = pages.aPropos.chronologie.find((f) => f.titre.startsWith("Stage chez ACCORTEM"))!;
    expect(stage.date).toBe("février 2026 – mai 2026");
    expect(stage.titre).toContain("seul développeur d'I Make My World");
    expect(projets.find((x) => x.slug === "i-make-my-world")!.debut).toBe("mars 2026");
    expect(JSON.stringify([projets, pages])).not.toMatch(/eden|wood forest/i);
  });
  it("frise de la page À propos triée par dateDebut (formation et stage se chevauchent)", () => {
    const etapes = frise();
    expect(etapes.map((e) => e.dateDebut)).toEqual([
      "2024-01",
      "2025-01",
      "2025-09",
      "2025-12",
      "2026-02",
      "2026-03",
      "2026-06",
      "2026-10",
    ]);
    for (const e of etapes) {
      expect(e.dateDebut).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
      // L'année de dateDebut est celle qui ouvre le texte affiché.
      expect(e.date).toMatch(new RegExp(`^(\\p{L}+ )?${e.dateDebut.slice(0, 4)}`, "u"));
    }
    expect(etapes.find((e) => e.genre === "formation")!.date).toBe("septembre 2025 – avril 2026");
    expect(etapes.map((e) => e.date)).toEqual([
      "2024",
      "2025",
      "septembre 2025 – avril 2026",
      "Décembre 2025",
      "février 2026 – mai 2026",
      "Mars 2026",
      "Juin 2026",
      "Octobre 2026",
    ]);
  });
});

describe("règles de contenu (requirements.md)", () => {
  const texte = JSON.stringify(projets).toLowerCase();
  it("aucun « junior » ni « senior »", () => {
    expect(texte).not.toMatch(/junior|senior/);
  });
  it("aucune adresse e-mail", () => {
    expect(texte).not.toMatch(/[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/);
  });
  it("espaces insécables avant « : » et « ? » et dans « 24 h » (design.md §3.2)", () => {
    const tout = JSON.stringify([projets, pages, site]);
    expect(tout).not.toMatch(/ [:?]|24 h/); // espace ordinaire interdite à ces endroits
  });
  it("aucun paiement en ligne annoncé pour RepaTek et I Make My World", () => {
    for (const slug of ["repatek", "i-make-my-world"]) {
      const p = JSON.stringify(projets.find((x) => x.slug === slug)).toLowerCase();
      expect(p).not.toMatch(/paiement/);
    }
  });
  // Décision d'Awad du 28/12/2026 : portfolio exclusivement freelance.
  const affiche = JSON.stringify([projets, pages, site])
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/"\w+":/g, ""); // sans les noms des clés
  it("aucune communication salariée : ni CDI, ni CDD, ni poste, ni recruteur", () => {
    expect(affiche).not.toMatch(/\bCDI\b|\bCDD\b|recruteur|employeur|offre d'emploi|un poste|entretien/i);
  });
  // Textes écrits hors de content/ : pages, composants, WebMCP et README.
  it("mêmes interdits dans les textes hors de content/", () => {
    const fichiers = [...globSync("{app,components}/**/*.{ts,tsx}"), "public/webmcp.js", "README.md"];
    expect(fichiers.length).toBeGreaterThan(20);
    for (const f of fichiers)
      expect(readFileSync(f, "utf8").replace(/[\u00a0\u202f]|&nbsp;/g, " "), f).not.toMatch(
        /\bCDI\b|\bCDD\b|recruteur|un poste|entretien|sous 24 h|185 tests|AI Agent Engineer\b|projets? livrés?|siret|quimper/i,
      );
  });
  it("titre : FullStack seul ; l'IA reste dans le sous-titre et sa section", () => {
    expect(pages.accueil.titrePage).toBe("Développeur FullStack TypeScript freelance — Awad Dev");
    expect(affiche).not.toMatch(/AI Agent Engineer\b/);
    expect(pages.accueil.sousAccroche).toContain("expertise complémentaire en ingénierie d'agents IA");
    expect(pages.accueil.ia.titre).toBe("AI Agent Engineering, en complément");
  });
  it("« Projets réalisés », jamais « livrés » ; aucun total de tests ni promesse de suivi", () => {
    expect(pages.accueil.projets.titre).toBe("Projets réalisés");
    expect(affiche).not.toMatch(/projets? livrés?|185|points réguliers|versions régulières|informé à chaque étape/i);
  });
  // Vérifié dans le code du projet le 28/12/2026 : rôles et propriétaire contrôlés par l'API ; images servies sans connexion.
  it("I Make My World : droits par rôle, jamais attribués au JWT ; images non présentées comme privées", () => {
    const p = projets.find((x) => x.slug === "i-make-my-world")!;
    expect(p.defis[0]).toContain("Chaque profil");
    expect(p.choix[0]!.raison).toContain("vérifie le rôle du compte et le propriétaire du contenu");
    expect(JSON.stringify(p.choix)).not.toMatch(/JWT/);
    expect(JSON.stringify(p)).not.toMatch(/images privées|espace privé|accessibles à tout le monde/);
  });
  it("délai de réponse unique : 24 à 48 h", () => {
    expect(affiche).not.toMatch(/sous 24 h/);
    for (const t of [pages.accueil.contact.delai, pages.contact.description, pages.contact.messages.succes])
      expect(t.replace(/\u00a0/g, " ")).toContain("sous 24 à 48 h");
  });
  it("aucun engagement non validé : corrections offertes, garantie, SIRET, entreprise immatriculée", () => {
    expect(affiche).not.toMatch(/offert|garanti[^r]|siret|immatricul|micro-?entreprise/i);
  });
  it("zones d'intervention, jamais un lieu de résidence", () => {
    expect(pages.accueil.lieu).toBe(
      "Interventions à Paris / Île-de-France · Full remote partout en France · Mobilité nationale",
    );
    expect(affiche).not.toMatch(/basé (à|en)|j'habite|quimper/i);
  });
  it("AI Agent Engineering : niveaux de preuve nommés et limites dites", () => {
    const { niveaux, transparence } = pages.accueil.ia;
    expect(niveaux.map((n) => n.niveau)).toEqual(["Pratique", "Laboratoire", "Prototype en ligne"]);
    expect(niveaux[1]!.texte).toContain("n'exécute pas encore d'agent");
    expect(transparence).toContain("pas encore livré d'agent IA en production chez un client");
    expect(affiche).not.toMatch(/serveurs? MCP/i);
  });
  it("trois offres complètes, chacune menant au formulaire", () => {
    expect(pages.accueil.offres.liste).toHaveLength(3);
    for (const o of pages.accueil.offres.liste) {
      for (const champ of [o.probleme, o.solution, o.resultat, o.format]) expect(champ).toBeTruthy();
      expect(o.perimetre.length).toBeGreaterThan(0);
      expect(o.lien).toMatch(/^\/contact\//);
    }
  });
  it("chaque lien ?demande= correspond à un choix du formulaire", () => {
    const liens = [...affiche.matchAll(/\?demande=([^"&]+)/g)].map((x) => x[1]);
    expect(liens.length).toBeGreaterThan(0);
    const choix = pages.contact.champs.demandes.map((x) => x.toLowerCase());
    for (const l of liens) expect(choix).toContain(l);
  });
});
