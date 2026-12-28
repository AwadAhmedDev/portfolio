// Règles du formulaire de contact, identiques à celles du script PHP (architecture.md §6.1).
// Côté navigateur, elles servent seulement à afficher les erreurs plus vite : le serveur revérifie tout.
import { contact } from "@/content/pages";

export const DEMANDES = contact.champs.demandes;
export type Champ = "nom" | "email" | "telephone" | "demande" | "message" | "accord";
export type Saisie = {
  nom: string;
  email: string;
  telephone: string;
  demande: string;
  message: string;
  accord: boolean;
};
export type Erreurs = Partial<Record<Champ, string>>;

const longueur = (s: string) => [...s].length; // compte les caractères, pas les octets (comme mb_strlen)
const CONTROLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
// Même résultat que FILTER_VALIDATE_EMAIL en PHP pour les adresses courantes (tests/emails.json).
const EMAIL =
  /^(?=[^@]{1,64}@)[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
// Caractères invisibles : ils ne comptent pas comme du texte. Même liste dans ContactHandler.php.
const INVISIBLES = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu;
const visible = (s: string) => s.replace(INVISIBLES, "").trim();
// E-mail copié d'une page ou d'un carnet d'adresses : seuls sont retirés les caractères qui ne s'affichent pas et ne
// changent rien à la lecture d'une adresse : espace sans largeur, gauche-à-droite, isolat neutre et leurs fins, liant, BOM.
// Restent, donc refusés : ceux qui peuvent changer l'ordre affiché (U+200F, U+202B, U+202D, U+202E, U+2067), les
// liants U+200C et U+200D, utiles à certaines écritures, et le tiret conditionnel U+00AD. Même liste dans ContactHandler.php.
const INVISIBLES_EMAIL = /[\u200B\u200E\u202A\u202C\u2060\u2066\u2068\u2069\uFEFF]/gu;
export const nettoyerEmail = (s: string) => s.replace(INVISIBLES_EMAIL, "").trim();
// Âge minimal du jeton exigé par le serveur, qui le mesure lui-même (anti-robots) : même valeur dans ContactHandler.php.
export const DUREE_MIN_MS = 3000;
// Numéro copié d'une page ou d'un carnet d'adresses : caractères invisibles retirés, toute espace ou tout tiret ramené
// à sa forme simple. Un retour à la ligne reste refusé. Même nettoyage dans ContactHandler.php.
export const nettoyerTelephone = (s: string) =>
  s
    .replace(INVISIBLES, "")
    .replace(/[\t\p{Zs}]/gu, " ")
    .replace(/\p{Pd}/gu, "-")
    .trim();
// 8 à 15 chiffres, avec espaces, points, tirets ou parenthèses. Même règle dans ContactHandler.php.
const TELEPHONE = /^\(?\+?(?:[ .()-]*[0-9]){8,15}[ .()-]*$/;

export function valider(s: Saisie): Erreurs {
  const m = contact.messages;
  const e: Erreurs = {};
  const nom = s.nom.trim();
  if (!visible(nom)) e.nom = m.vide;
  else if (longueur(nom) > 100 || CONTROLE.test(nom)) e.nom = m.vide;

  const email = nettoyerEmail(s.email);
  if (!email) e.email = m.vide;
  else if (longueur(email) > 254 || !EMAIL.test(email)) e.email = m.emailInvalide;

  const telephone = nettoyerTelephone(s.telephone);
  if (telephone && (longueur(telephone) > 30 || !TELEPHONE.test(telephone))) e.telephone = m.telephoneInvalide;

  if (s.demande && !DEMANDES.includes(s.demande)) e.demande = m.refuse;

  const message = s.message.trim();
  if (!visible(message)) e.message = m.vide;
  else if (longueur(visible(message)) < 20) e.message = m.tropCourt;
  else if (longueur(message) > 3000) e.message = m.tropLong;

  if (!s.accord) e.accord = m.accord;
  return e;
}

// Pendant la saisie, l'erreur d'un champ disparaît dès qu'il redevient valide (roadmap RM3).
// Aucune nouvelle erreur n'apparaît avant l'envoi, et les autres champs ne changent pas.
export function retirerErreurCorrigee(erreurs: Erreurs, k: Champ, s: Saisie): Erreurs {
  if (!erreurs[k] || valider(s)[k]) return erreurs;
  const reste = { ...erreurs };
  delete reste[k];
  return reste;
}
