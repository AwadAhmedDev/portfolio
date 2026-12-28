import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contact } from "@/content/pages";
import { DUREE_MIN_MS, nettoyerEmail, retirerErreurCorrigee, valider, type Saisie } from "@/lib/validation";
import emails from "../emails.json";
import telephones from "../telephones.json";

const ok: Saisie = {
  nom: "Camille",
  email: "camille@example.org",
  telephone: "",
  demande: "",
  message: "Bonjour, je souhaite créer une application.",
  accord: true,
};
const m = contact.messages;

describe("validation du formulaire (contenus.md §5.2, architecture.md §6.1)", () => {
  it("accepte une saisie valide, avec ou sans type de demande (facultatif, C16)", () => {
    expect(valider(ok)).toEqual({});
    for (const demande of contact.champs.demandes) expect(valider({ ...ok, demande })).toEqual({});
  });
  it("champs obligatoires vides", () => {
    expect(valider({ ...ok, nom: "  ", email: "", message: "" })).toEqual({
      nom: m.vide,
      email: m.vide,
      message: m.vide,
    });
  });
  it("e-mail invalide ou trop long", () => {
    expect(valider({ ...ok, email: "camille@" }).email).toBe(m.emailInvalide);
    expect(valider({ ...ok, email: `${"a".repeat(250)}@b.fr` }).email).toBe(m.emailInvalide);
  });
  // Mêmes adresses vérifiées par tests/php/contact-handler.test.php.
  it.each(emails.acceptes)("e-mail accepté : %j", (email) => {
    expect(valider({ ...ok, email }).email).toBeUndefined();
  });
  it.each(emails.refuses)("e-mail refusé : %j", (email) => {
    expect(valider({ ...ok, email }).email).toBe(m.emailInvalide);
  });
  it.each(emails.nettoyes)("e-mail collé nettoyé : %j", ({ saisi, attendu }) => {
    expect(nettoyerEmail(saisi)).toBe(attendu);
    expect(valider({ ...ok, email: saisi }).email).toBeUndefined();
  });
  it("e-mail fait seulement de caractères invisibles : champ vide", () => {
    expect(valider({ ...ok, email: " \u200B\u2060 " }).email).toBe(m.vide);
  });
  it("caractères invisibles : jamais comptés comme du texte, gardés dans un vrai nom", () => {
    expect(valider({ ...ok, nom: "\u200B\u2060" }).nom).toBe(m.vide);
    expect(valider({ ...ok, message: "\u200B".repeat(30) }).message).toBe(m.vide);
    expect(valider({ ...ok, message: "a" + "\u200B".repeat(30) }).message).toBe(m.tropCourt);
    expect(valider({ ...ok, nom: "Ca\u200Bmille" }).nom).toBeUndefined();
  });
  it("message de 20 à 3 000 caractères, comptés en caractères et non en octets", () => {
    expect(valider({ ...ok, message: "é".repeat(19) }).message).toBe(m.tropCourt);
    expect(valider({ ...ok, message: "é".repeat(20) }).message).toBeUndefined();
    expect(valider({ ...ok, message: "é".repeat(3000) }).message).toBeUndefined();
    expect(valider({ ...ok, message: "é".repeat(3001) }).message).toBe(m.tropLong);
  });
  it("nom de plus de 100 caractères ou avec un caractère de contrôle refusé", () => {
    expect(valider({ ...ok, nom: "a".repeat(101) }).nom).toBeDefined();
    expect(valider({ ...ok, nom: "Ca\u0007mille" }).nom).toBeDefined();
  });
  it("type de demande inconnu refusé", () => {
    expect(valider({ ...ok, demande: "Autre chose" }).demande).toBeDefined();
  });
  // Mêmes numéros vérifiés par tests/php/contact-handler.test.php.
  it.each(["", "  ", ...telephones.acceptes])("téléphone facultatif accepté : %j", (telephone) => {
    expect(valider({ ...ok, telephone }).telephone).toBeUndefined();
  });
  it.each(telephones.refuses)("téléphone refusé : %j", (telephone) => {
    expect(valider({ ...ok, telephone }).telephone).toBe(m.telephoneInvalide);
  });
  it("le script PHP a les mêmes choix, règles de téléphone, caractères retirés des e-mails et durée minimale que le navigateur", () => {
    const php = readFileSync("public/_app/ContactHandler.php", "utf8");
    const ts = readFileSync("lib/validation.ts", "utf8");
    expect(php).toContain(`DEMANDES = [${contact.champs.demandes.map((x) => `'${x}'`).join(", ")}]`);
    const regle = ts.match(/const TELEPHONE = \/(.+)\/;/)?.[1];
    expect(regle).toBeTruthy();
    expect(php).toContain(`TELEPHONE = '/${regle}/D'`);
    const invisibles = ts.match(/const INVISIBLES_EMAIL = \/(.+)\/gu;/)?.[1]?.replace(/\\u(\w{4})/g, "\\x{$1}");
    expect(invisibles).toBeTruthy();
    expect(php).toContain(`INVISIBLES_EMAIL = '/${invisibles}/u'`);
    expect(php).toContain(`DUREE_MIN_MS = ${DUREE_MIN_MS};`);
  });
  it("case d'accord obligatoire", () => {
    expect(valider({ ...ok, accord: false }).accord).toBe(m.accord);
  });
});

describe("erreur retirée dès que le champ redevient valide (roadmap RM3)", () => {
  const erreurs = { message: m.tropCourt, email: m.emailInvalide };
  it("retire seulement l'erreur du champ corrigé", () => {
    expect(retirerErreurCorrigee(erreurs, "message", ok)).toEqual({ email: m.emailInvalide });
  });
  it("garde l'erreur tant que le champ reste invalide", () => {
    expect(retirerErreurCorrigee(erreurs, "message", { ...ok, message: "trop court" })).toBe(erreurs);
  });
  it("n'ajoute aucune erreur pendant la saisie", () => {
    expect(retirerErreurCorrigee({}, "nom", { ...ok, nom: "" })).toEqual({});
  });
});
