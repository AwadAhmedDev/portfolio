import { sep } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error script Node sans types
import { cheminPlat } from "../../scripts/segments-plats.mjs";
// @ts-expect-error script Node sans types
import { ajouterMeta, erreursCsp, politique } from "../../scripts/csp-hashes.mjs";
// @ts-expect-error script Node sans types
import { mesurerPage } from "../../scripts/js-budget.mjs";

const j = (...p: string[]) => p.join(sep);

describe("noms plats du préchargement (segments-plats.mjs)", () => {
  it("dossiers → points", () => {
    expect(cheminPlat(j("projets", "__next.projets", "__PAGE__.txt"))).toBe(
      j("projets", "__next.projets.__PAGE__.txt"),
    );
    expect(cheminPlat(j("projets", "repatek", "__next.projets", "$d$slug", "__PAGE__.txt"))).toBe(
      j("projets", "repatek", "__next.projets.$d$slug.__PAGE__.txt"),
    );
  });
  it("ignore les fichiers déjà plats et les autres fichiers", () => {
    expect(cheminPlat("__next.__PAGE__.txt")).toBeNull();
    expect(cheminPlat(j("projets", "index.txt"))).toBeNull();
  });
});

describe("CSP par empreintes (csp-hashes.mjs)", () => {
  const html =
    '<html><head><title>x</title></head><body><script>alert(1)</script><script src="/a.js"></script></body></html>';
  it("empreinte SHA-256 de chaque script intégré, sans unsafe-inline ni unsafe-eval", () => {
    const p = politique(html);
    expect(p).toContain("'sha256-");
    expect(p).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(p).not.toContain("frame-ancestors"); // ignoré dans une meta : il est dans l'en-tête HTTP
  });
  it("balise meta placée en tout premier dans <head>", () => {
    expect(ajouterMeta(html)).toMatch(/^<html><head><meta http-equiv="Content-Security-Policy"/);
  });
  it("refuse style= et les attributs d'événement", () => {
    expect(erreursCsp('<div style="color:red"></div>')).toHaveLength(1);
    expect(erreursCsp('<button onclick="x()"></button>')).toHaveLength(1);
    expect(erreursCsp('<div class="a"></div>')).toEqual([]);
  });
});

describe("budget JavaScript (js-budget.mjs)", () => {
  it("ignore noModule quelle que soit la casse, compte chaque fichier une fois", () => {
    const html =
      '<script src="/a.js" async></script><script src="/a.js"></script><script src="/vieux.js" noModule=""></script>';
    const lus: string[] = [];
    const r = mesurerPage(html, (u: string) => {
      lus.push(u);
      return Buffer.from("x".repeat(100));
    });
    expect(lus).toEqual(["/a.js"]);
    expect(r.fichiers).toBe(1);
  });

  it("ne compte pas les blocs de données JSON-LD ou JSON (jamais exécutés)", () => {
    const lire = () => Buffer.from("");
    const seul = mesurerPage("<script>var a=1</script>", lire);
    for (const donnees of [
      '<script type="application/ld+json">{"@type":"Person"}</script>',
      "<script TYPE='application/json'>{}</script>",
      "<script type=application/ld+json>{}</script>",
    ]) {
      const r = mesurerPage(`<script>var a=1</script>${donnees}`, lire);
      expect(r.integres).toBe(1);
      expect(r.total).toBe(seul.total);
    }
  });

  it("compte toujours les scripts exécutables, même déguisés en données", () => {
    const lire = () => Buffer.from("");
    for (const code of [
      '<script data-type="application/json">alert(1)</script>',
      '<script type="module" data-x=\'type="application/ld+json"\'>alert(1)</script>',
      '<script type="text/javascript">alert(1)</script>',
      '<script type="application/json+x">alert(1)</script>',
      '<script type="module" type="application/json">alert(1)</script>', // le premier type compte
    ]) {
      expect(mesurerPage(code, lire).integres, code).toBe(1);
    }
  });

  it("un fichier JavaScript cité dans un bloc de données reste compté", () => {
    const lus: string[] = [];
    const r = mesurerPage('<script type="application/json">{"c":"/_next/static/chunks/a.js"}</script>', (u: string) => {
      lus.push(u);
      return Buffer.from("x".repeat(100));
    });
    expect(lus).toEqual(["/_next/static/chunks/a.js"]);
    expect(r.integres).toBe(0);
  });
});
