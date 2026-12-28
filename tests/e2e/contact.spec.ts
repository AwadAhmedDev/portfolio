// Formulaire de contact : les états de design.md §5.3, avec un envoi simulé (aucun e-mail réel).
import { expect, test, type Page, type Request } from "@playwright/test";
import { contact } from "../../content/pages";
import { CTA } from "../../content/site";
import { DUREE_MIN_MS } from "../../lib/validation";

const m = contact.messages;
const MESSAGE = "Bonjour, je souhaite créer une application.";

// Attend que React ait pris la main sur le formulaire : avant, la saisie et l'envoi sont perdus
// (cause des échecs au hasard sous WebKit, plus lent à charger).
async function ouvrir(page: Page, adresse = "/contact/") {
  await page.goto(adresse);
  await page.waitForFunction(() => {
    const form = document.querySelector("form");
    return !!form && Object.keys(form).some((k) => k.startsWith("__reactProps"));
  });
}

async function remplir(page: Page) {
  await page.getByLabel(/Votre nom/).fill("Camille");
  await page.getByLabel(/Votre adresse e-mail/).fill("camille@example.org");
  await page.getByLabel(/Décrivez votre besoin/).fill(MESSAGE);
  await page.getByRole("checkbox").check();
}

const demandeJeton = (r: Request) => r.postDataJSON().action === "jeton";

// Faux script : un jeton différent à chaque demande, puis les réponses données, dans l'ordre (la dernière se répète).
// Renvoie les messages reçus, avec l'heure de chaque appel mesurée hors du navigateur.
async function simuler(page: Page, ...reponses: [statut: number, corps: object | "coupure"][]) {
  const recus: { message: Record<string, unknown>; attente: number }[] = [];
  let jetons = 0;
  let donne = 0;
  await page.route("**/contact.php", async (r) => {
    if (demandeJeton(r.request())) {
      donne = performance.now();
      return r.fulfill({ status: 200, json: { jeton: `jeton-${++jetons}` } });
    }
    recus.push({ message: r.request().postDataJSON(), attente: performance.now() - donne });
    const [statut, corps] = reponses[Math.min(recus.length, reponses.length) - 1]!;
    return corps === "coupure" ? r.abort() : r.fulfill({ status: statut, json: corps });
  });
  return recus;
}

const envoyer = (page: Page) => page.getByRole("button", { name: "Envoyer le message" }).click();

test("envoi vide : erreurs sous les champs et focus sur le premier", async ({ page }) => {
  await ouvrir(page);
  await envoyer(page);
  await expect(page.locator("#nom-erreur")).toContainText(m.vide);
  await expect(page.locator("#accord-erreur")).toContainText(m.accord);
  await expect(page.getByLabel(/Votre nom/)).toBeFocused();
  await expect(page.getByLabel(/Votre nom/)).toHaveAttribute("aria-invalid", "true");
});

test("l'erreur d'un champ disparaît dès qu'il redevient valide (RM3)", async ({ page }) => {
  await ouvrir(page);
  await envoyer(page);
  await page.getByLabel(/Votre nom/).fill("Camille");
  await expect(page.locator("#nom-erreur")).toHaveCount(0);
  await expect(page.locator("#email-erreur")).toBeVisible();
});

test("envoi réussi : confirmation et formulaire vidé", async ({ page }) => {
  await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
  await expect(page.getByLabel(/Votre nom/)).toHaveValue("");
});

test("envoi rapide : le navigateur attend le délai du serveur, aucun message perdu", async ({ page }) => {
  const recus = await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
  expect(recus).toHaveLength(1);
  expect(recus[0]!.attente).toBeGreaterThanOrEqual(DUREE_MIN_MS);
  expect(recus[0]!.message).toMatchObject({ jeton: "jeton-1", site_web: "" });
  expect(recus[0]!.message).not.toHaveProperty("duree"); // le serveur mesure lui-même
});

test("jeton refusé (expiré, page restée ouverte) : renouvelé une fois, message envoyé", async ({ page }) => {
  const recus = await simuler(page, [403, { erreur: "jeton" }], [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes, { timeout: 15_000 });
  expect(recus.map((x) => x.message.jeton)).toEqual(["jeton-1", "jeton-2"]);
  expect(recus[1]!.attente).toBeGreaterThanOrEqual(DUREE_MIN_MS);
});

test("jeton refusé deux fois : échec affiché, saisie conservée, pas de boucle", async ({ page }) => {
  const recus = await simuler(page, [403, { erreur: "jeton" }]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("alert")).toContainText("n'a pas pu être envoyé", { timeout: 15_000 });
  await expect(page.getByLabel(/Décrivez votre besoin/)).toHaveValue(MESSAGE);
  expect(recus).toHaveLength(2);
});

for (const [cas, statut, corps] of [
  ["réponse incertaine", 502, { erreur: "incertain" }],
  ["envoi encore en cours", 409, { erreur: "incertain" }],
  ["réseau coupé", 0, "coupure"],
] as const)
  test(`${cas} : ni succès ni échec annoncé, nouvel essai avec le même jeton`, async ({ page }) => {
    const recus = await simuler(page, [statut, corps], [200, { ok: true }]);
    await ouvrir(page);
    await remplir(page);
    await envoyer(page);
    await expect(page.locator("form").getByRole("alert")).toHaveText(m.incertain);
    await expect(page.locator("form").getByRole("status")).toHaveCount(0);
    await expect(page.getByLabel(/Décrivez votre besoin/)).toHaveValue(MESSAGE);
    await envoyer(page);
    await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
    expect(recus[1]!.message).toEqual(recus[0]!.message); // même jeton, même contenu : le serveur ne l'envoie qu'une fois
  });

test("après un envoi réussi, le message suivant prend un autre jeton ; actualiser la page aussi", async ({ page }) => {
  const recus = await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  for (const n of [1, 2]) {
    await remplir(page);
    await envoyer(page);
    await expect.poll(() => recus.length, { timeout: 10_000 }).toBe(n);
    await expect(page.getByLabel(/Votre nom/)).toHaveValue("");
  }
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
  expect(new Set(recus.map((x) => x.message.jeton)).size).toBe(3);
});

test("champ caché rempli : aucun faux succès", async ({ page }) => {
  await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  await page.locator("#site_web").evaluate((e) => ((e as HTMLInputElement).value = "x"));
  await envoyer(page);
  await expect(page.locator("form").getByRole("alert")).toContainText("n'a pas pu être envoyé");
  await expect(page.locator("form").getByRole("status")).toHaveCount(0);
  await expect(page.getByLabel(/Votre nom/)).toHaveValue("Camille");
});

test("réponse 200 qui ne vient pas du script : aucun faux succès", async ({ page }) => {
  await page.route("**/contact.php", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>Page</p>" }));
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("alert")).toContainText("n'a pas pu être envoyé");
  await expect(page.getByLabel(/Votre nom/)).toHaveValue("Camille");
});

test("réponse 200 au message qui ne vient pas du script : aucun faux succès", async ({ page }) => {
  await simuler(page, [200, {}]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("alert")).toContainText("n'a pas pu être envoyé");
});

test("heure de l'ordinateur reculée pendant la saisie : le message part quand même", async ({ page }) => {
  await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  await page.evaluate(() => {
    Date.now = () => 0;
  });
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
});

test("refus du serveur (422) : message clair, focus sur le champ, saisie conservée", async ({ page }) => {
  await simuler(page, [422, { erreur: "validation", champs: ["message", "demande"] }]);
  await ouvrir(page, "/contact/?demande=corriger");
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("#demande-erreur")).toContainText(m.refuse);
  await expect(page.locator("#message-erreur")).toContainText(m.refuse);
  await expect(page.getByRole("radio", { name: "Construire" })).toBeFocused();
  await expect(page.getByLabel(/Décrivez votre besoin/)).toHaveValue(MESSAGE);
});

test("« Cadrer une mission » depuis Contact efface le besoin coché, pas la saisie", async ({ page }) => {
  await ouvrir(page, "/contact/?demande=automatiser");
  await expect(page.getByRole("radio", { name: "Automatiser" })).toBeChecked();
  await page.getByLabel(/Votre nom/).fill("Camille");
  const cta = page.getByRole("banner").getByRole("link", { name: CTA });
  // Ctrl + clic ouvre un autre onglet : le besoin reste coché ici.
  await cta.click({ modifiers: ["ControlOrMeta"] });
  await expect(page.getByRole("radio", { name: "Automatiser" })).toBeChecked();
  await cta.click();
  await expect(page).toHaveURL(/\/contact\/$/);
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("radio", { name: "Corriger" }).check();
  await cta.click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(page.getByLabel(/Votre nom/)).toHaveValue("Camille");
});

// Régression du 28/12/2026 : boutons radio réduits à 4 px et texte hors du cadre sur petit mobile.
test("« Votre besoin » : boutons de 20 px et texte dans le cadre, de 320 à 1 280 px", async ({ page }) => {
  for (const largeur of [320, 360, 375, 390, 640, 768, 1024, 1280]) {
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto("/contact/");
    const choix = await page.getByRole("radio").evaluateAll((radios) =>
      radios.map((r) => {
        const cadre = r.closest("label")!;
        const { width, height } = r.getBoundingClientRect();
        return { width, height, x: cadre.getBoundingClientRect().x, deborde: cadre.scrollWidth > cadre.clientWidth };
      }),
    );
    expect(choix).toHaveLength(contact.champs.demandes.length);
    for (const c of choix) expect(c, `${largeur} px`).toMatchObject({ width: 20, height: 20, deborde: false });
    if (largeur < 640) expect(new Set(choix.map((c) => c.x)).size, `une colonne à ${largeur} px`).toBe(1);
  }
});

test("e-mail collé avec des caractères invisibles : accepté, une adresse malformée reste refusée", async ({ page }) => {
  await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  const email = page.getByLabel(/Votre adresse e-mail/);
  await email.fill("camille.\u200B@example.org");
  await envoyer(page);
  await expect(page.locator("#email-erreur")).toContainText(m.emailInvalide);
  await email.fill("\u200Bcamille\u2060@example.org\u200E");
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
});

test("trop de demandes : alerte et saisie conservée", async ({ page }) => {
  await simuler(page, [429, { erreur: "trop" }]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("alert")).toHaveText(m.tropDeDemandes);
  await expect(page.getByLabel(/Décrivez votre besoin/)).toHaveValue(MESSAGE);
  await expect(page.getByLabel(/Votre nom/)).toHaveValue("Camille");
});

test("envoi impossible : alerte avec lien LinkedIn et saisie conservée", async ({ page }) => {
  await simuler(page, [502, { erreur: "envoi" }]);
  await ouvrir(page);
  await remplir(page);
  await envoyer(page);
  await expect(page.locator("form").getByRole("alert").getByRole("link", { name: "LinkedIn" })).toBeVisible();
  await expect(page.getByLabel(/Décrivez votre besoin/)).toHaveValue(MESSAGE);
});

test("téléphone facultatif : envoyé s'il est valide, erreur sous le champ sinon", async ({ page }) => {
  const recus = await simuler(page, [200, { ok: true }]);
  await ouvrir(page);
  await remplir(page);
  await page.getByLabel(/Votre téléphone/).fill("abc");
  await envoyer(page);
  await expect(page.locator("#telephone-erreur")).toContainText(m.telephoneInvalide);
  await expect(page.getByLabel(/Votre téléphone/)).toBeFocused();
  await page.getByLabel(/Votre téléphone/).fill("06 00 00 00 00");
  await envoyer(page);
  await expect(page.locator("form").getByRole("status")).toHaveText(m.succes);
  expect(recus[0]!.message).toMatchObject({ telephone: "06 00 00 00 00" });
});

for (const choix of ["Construire", "Renforcer"])
  test(`?demande=${choix.toLowerCase()} choisit « ${choix} »`, async ({ page }) => {
    await ouvrir(page, `/contact/?demande=${choix.toLowerCase()}`);
    await expect(page.getByRole("radio", { name: choix })).toBeChecked();
  });

// Anciens liens du site et valeurs inconnues : le formulaire s'ouvre, sans choix coché.
for (const valeur of ["freelance", "poste", "constructor"])
  test(`?demande=${valeur} ne coche rien`, async ({ page }) => {
    await ouvrir(page, `/contact/?demande=${valeur}`);
    await expect(page.getByRole("radio")).toHaveCount(contact.champs.demandes.length);
    await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  });
