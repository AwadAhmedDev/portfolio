import { describe, expect, it } from "vitest";
import * as pages from "@/content/pages";
import { projets } from "@/content/projets";
import * as site from "@/content/site";
import { frise } from "@/lib/frise";
import {
  detailTests,
  executionsCI,
  nbClientsEnLigne,
  nbProjetsEnLigne,
  nbSites100Ordinateur,
  nbSitesSeo100,
  totalTestsDistincts,
} from "@/lib/stats";

describe("chiffres officiels (design.md §7.1)", () => {
  it("185 tests distincts au total", () => {
    expect(totalTestsDistincts()).toBe(185);
  });
  it("détail dans l'ordre validé C14", () => {
    expect(detailTests()).toEqual([17, 45, 16, 63, 24, 20]);
  });
  it("le template compte 20 tests distincts et 27 exécutions", () => {
    const t = projets.find((p) => p.slug === "template-nextjs")!;
    expect(executionsCI(t)).toBe(27);
  });
  it("5 projets en ligne et 2 sites à 100 / 100 sur ordinateur", () => {
    expect(nbProjetsEnLigne()).toBe(5);
    expect(nbSites100Ordinateur()).toBe(2);
  });
  it("preuves de l'accueil : 3 sites clients en ligne, 4 sites à 100/100 en référencement", () => {
    expect(nbClientsEnLigne()).toBe(3);
    expect(nbSitesSeo100()).toBe(4);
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
  it("positionnement de l'accueil aligné sur le CV et LinkedIn (02/12/2026)", () => {
    const phrase = "Ouvert aux postes en CDI/CDD et aux collaborations sur des projets web.";
    expect(pages.accueil.disponibilite).toBe(phrase);
    expect(pages.accueil.description).toContain(phrase);
    expect(`${pages.accueil.disponibilite} ${pages.accueil.description}`).not.toMatch(/freelance/i);
  });
  it("positionnement de la page Contact aligné sur l'accueil (02/12/2026)", () => {
    const { description, intro, reperes } = pages.contact;
    expect(reperes.find((r) => r.titre === "Disponibilité")?.texte).toBe(
      "Postes en CDI/CDD et collaborations sur des projets web.",
    );
    // « Projet freelance » reste un choix du formulaire, vérifié aussi par le script PHP : il n'est pas testé ici.
    expect(JSON.stringify([description, intro, reperes])).not.toMatch(/freelance/i);
  });
});
