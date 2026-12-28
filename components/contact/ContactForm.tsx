"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { contact } from "@/content/pages";
import { liens } from "@/content/site";
import { bouton } from "@/components/ui/styles";
import {
  DEMANDES,
  DUREE_MIN_MS,
  retirerErreurCorrigee,
  valider,
  type Champ,
  type Erreurs,
  type Saisie,
} from "@/lib/validation";

type Etat = "normal" | "envoi" | "succes" | "trop" | "echec" | "incertain";
type Reponse = { ok?: boolean; erreur?: string; champs?: Champ[]; jeton?: string } | null;
const VIDE: Saisie = { nom: "", email: "", telephone: "", demande: "", message: "", accord: false };
const ORDRE: Champ[] = ["nom", "email", "telephone", "demande", "message", "accord"];
const c = contact.champs;
const m = contact.messages;

const champ =
  "mt-2 w-full rounded-[10px] border border-input bg-card px-3 text-foreground aria-[invalid=true]:border-2 aria-[invalid=true]:border-destructive read-only:opacity-100";

// Les offres mènent ici avec ?demande=construire, corriger, renforcer ou automatiser : le besoin est pré-coché.
// Lu dans l'adresse, jamais au build ; une autre valeur, dont les anciens liens freelance et poste, ne coche rien.
const sansAbonnement = () => () => {};
const demandeDeLAdresse = () => {
  const voulue = new URLSearchParams(location.search).get("demande");
  return DEMANDES.find((d) => d.toLowerCase() === voulue) ?? "";
};
const auBuild = () => "";
async function appeler(donnees: object): Promise<{ statut: number; corps: Reponse }> {
  const rep = await fetch("/contact.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donnees),
  });
  return { statut: rep.status, corps: (await rep.json().catch(() => null)) as Reponse };
}
// Jeton daté et signé par le serveur, seul juge du délai minimal. « recu » sert seulement à attendre avant d'envoyer ;
// performance.now() ne dépend pas de l'heure de l'ordinateur.
const demanderJeton = () =>
  appeler({ action: "jeton" }).then(
    ({ corps }) => (typeof corps?.jeton === "string" ? { valeur: corps.jeton, recu: performance.now() } : null),
    () => null,
  );
const delaiEcoule = (recu: number) =>
  new Promise((fin) => setTimeout(fin, DUREE_MIN_MS + 50 - (performance.now() - recu)));
// Champ refusé par le serveur alors que le navigateur l'avait accepté.
const refus: Erreurs = { email: m.emailInvalide, telephone: m.telephoneInvalide, accord: m.accord };

function Erreur({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 flex items-center gap-2 text-[14px] text-destructive">
      <span aria-hidden="true">!</span>
      {message}
    </p>
  );
}

// Formulaire de contact : 7 états (design.md §5.3), envoi en JSON vers /contact.php (architecture.md §6.1).
export function ContactForm() {
  const [champs, setChamps] = useState<Saisie>(VIDE);
  const [demandeChoisie, setDemandeChoisie] = useState<string | null>(null);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [etat, setEtat] = useState<Etat>("normal");
  const jeton = useRef<ReturnType<typeof demanderJeton> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const demandeAdresse = useSyncExternalStore(sansAbonnement, demandeDeLAdresse, auBuild);
  const saisie: Saisie = { ...champs, demande: demandeChoisie ?? demandeAdresse };

  useEffect(() => {
    // Un lien vers /contact/ suivi depuis cette page (« Cadrer une mission ») efface le besoin coché, pas la saisie.
    const effacerBesoin = (ev: MouseEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return; // ouvert ailleurs : cette page ne change pas
      if ((ev.target as Element).closest('a[href="/contact/"]')) setDemandeChoisie("");
    };
    document.addEventListener("click", effacerBesoin);
    return () => document.removeEventListener("click", effacerBesoin);
  }, []);

  const envoiEnCours = etat === "envoi";
  const corriger = (k: Champ, suite: Saisie) => setErreurs((e) => retirerErreurCorrigee(e, k, suite));
  const maj = (k: Exclude<Champ, "demande">, v: string | boolean) => {
    setChamps((s) => ({ ...s, [k]: v }));
    corriger(k, { ...saisie, [k]: v });
  };
  const choisirDemande = (d: string) => {
    setDemandeChoisie(d);
    corriger("demande", { ...saisie, demande: d });
  };

  function allerALaPremiere(e: Erreurs): boolean {
    const premier = ORDRE.find((k) => e[k]);
    if (premier) formRef.current?.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus();
    return !!premier;
  }

  /** Envoie la saisie avec un jeton assez ancien. Jeton refusé (expiré, déjà utilisé) : un seul nouvel essai, avec un autre. */
  async function transmettre(piege: string, dernierEssai = false): Promise<{ statut: number; corps: Reponse } | null> {
    const recu = (await (jeton.current ??= demanderJeton())) ?? (await (jeton.current = demanderJeton()));
    if (!recu) {
      jeton.current = null;
      return null; // aucun jeton : rien n'a été envoyé
    }
    await delaiEcoule(recu.recu);
    const rep = await appeler({ ...saisie, site_web: piege, jeton: recu.valeur });
    if (rep.statut !== 403 || rep.corps?.erreur !== "jeton") return rep;
    jeton.current = null;
    return dernierEssai ? rep : transmettre(piege, true);
  }

  async function envoyer(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const e = valider(saisie);
    setErreurs(e);
    if (allerALaPremiere(e)) return setEtat("normal");
    setEtat("envoi");
    const piege = (formRef.current?.elements.namedItem("site_web") as HTMLInputElement | null)?.value ?? "";
    try {
      const rep = await transmettre(piege);
      if (!rep) return setEtat("echec");
      const { statut, corps } = rep;
      // Champ caché rempli (extension du navigateur) ou réponse qui ne vient pas du script : rien n'a été envoyé.
      if (statut === 200 && (piege || corps?.ok !== true)) setEtat("echec");
      else if (statut === 200) {
        jeton.current = null; // un jeton par message
        setChamps(VIDE);
        setDemandeChoisie("");
        setEtat("succes");
      } else if (statut === 429) setEtat("trop");
      // Envoi non confirmé, ou serveur coupé avant sa réponse. Le jeton est gardé : réessayer ne crée pas de doublon.
      else if (corps?.erreur === "incertain" || (statut >= 500 && !corps)) setEtat("incertain");
      else if (statut === 422) {
        const serveur: Erreurs = {};
        for (const k of ORDRE) if (corps?.champs?.includes(k)) serveur[k] = refus[k] ?? m.refuse;
        // Rendu immédiat : les champs doivent être réactivés avant de recevoir le focus.
        flushSync(() => {
          setErreurs(serveur);
          setEtat("normal");
        });
        if (!allerALaPremiere(serveur)) setEtat("echec");
      } else setEtat("echec");
    } catch {
      setEtat("incertain"); // réseau coupé pendant l'envoi : le message est peut-être arrivé
    }
  }

  const aide = (k: Champ, texteAide?: string) => {
    const ids = [texteAide && `${k}-aide`, erreurs[k] && `${k}-erreur`].filter(Boolean).join(" ");
    return ids || undefined;
  };

  return (
    <form
      ref={formRef}
      onSubmit={envoyer}
      onFocus={() => void (jeton.current ??= demanderJeton())}
      noValidate
      aria-busy={envoiEnCours}
      className="flex flex-col gap-6"
    >
      <div>
        <label htmlFor="nom" className="font-semibold">
          {c.nom} {c.obligatoire}
        </label>
        <input
          id="nom"
          name="nom"
          type="text"
          autoComplete="name"
          maxLength={100}
          value={saisie.nom}
          onChange={(e) => maj("nom", e.target.value)}
          readOnly={envoiEnCours}
          aria-invalid={!!erreurs.nom}
          aria-describedby={aide("nom")}
          className={`${champ} h-12`}
        />
        <Erreur id="nom-erreur" message={erreurs.nom} />
      </div>

      <div>
        <label htmlFor="email" className="font-semibold">
          {c.email} {c.obligatoire}
        </label>
        <p id="email-aide" className="text-[14px] text-muted-foreground">
          {c.emailAide}
        </p>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          value={saisie.email}
          onChange={(e) => maj("email", e.target.value)}
          readOnly={envoiEnCours}
          aria-invalid={!!erreurs.email}
          aria-describedby={aide("email", c.emailAide)}
          className={`${champ} h-12`}
        />
        <Erreur id="email-erreur" message={erreurs.email} />
      </div>

      <div>
        <label htmlFor="telephone" className="font-semibold">
          {c.telephone}
        </label>
        <p id="telephone-aide" className="text-[14px] text-muted-foreground">
          {c.telephoneAide}
        </p>
        <input
          id="telephone"
          name="telephone"
          type="tel"
          autoComplete="tel"
          maxLength={30}
          value={saisie.telephone}
          onChange={(e) => maj("telephone", e.target.value)}
          readOnly={envoiEnCours}
          aria-invalid={!!erreurs.telephone}
          aria-describedby={aide("telephone", c.telephoneAide)}
          className={`${champ} h-12`}
        />
        <Erreur id="telephone-erreur" message={erreurs.telephone} />
      </div>

      <fieldset aria-describedby={erreurs.demande ? "demande-erreur" : undefined}>
        <legend className="font-semibold">{c.demande}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {DEMANDES.map((d) => (
            <label
              key={d}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] border border-input px-3 has-[:checked]:border-2 has-[:checked]:border-primary has-[:checked]:bg-secondary"
            >
              <input
                type="radio"
                name="demande"
                value={d}
                checked={saisie.demande === d}
                onChange={() => choisirDemande(d)}
                disabled={envoiEnCours}
                className="controle shrink-0 rounded-full"
              />
              {d}
            </label>
          ))}
        </div>
        <Erreur id="demande-erreur" message={erreurs.demande} />
      </fieldset>

      <div>
        <label htmlFor="message" className="font-semibold">
          {c.message} {c.obligatoire}
        </label>
        <p id="message-aide" className="text-[14px] text-muted-foreground">
          {c.messageAide}
        </p>
        <textarea
          id="message"
          name="message"
          rows={7}
          value={saisie.message}
          onChange={(e) => maj("message", e.target.value)}
          readOnly={envoiEnCours}
          aria-invalid={!!erreurs.message}
          aria-describedby={aide("message", c.messageAide)}
          className={`${champ} py-3`}
        />
        <Erreur id="message-erreur" message={erreurs.message} />
      </div>

      {/* Champ piège anti-robots : invisible et hors de l'ordre de tabulation (architecture.md §6.1). */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="site_web">Ne pas remplir</label>
        <input id="site_web" name="site_web" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <div className="flex items-start gap-3">
          <input
            id="accord"
            name="accord"
            type="checkbox"
            checked={saisie.accord}
            onChange={(e) => maj("accord", e.target.checked)}
            disabled={envoiEnCours}
            aria-invalid={!!erreurs.accord}
            aria-describedby={erreurs.accord ? "accord-erreur" : undefined}
            className="controle mt-1 shrink-0 rounded-[4px]"
          />
          <label htmlFor="accord">
            {c.accord} {c.obligatoire}
          </label>
        </div>
        <a
          href="/mentions-legales/"
          className="ml-8 inline-flex min-h-11 items-center text-primary underline underline-offset-4"
        >
          {c.accordLien}
        </a>
        <Erreur id="accord-erreur" message={erreurs.accord} />
      </div>

      {/* Résultat à côté du bouton : visible sans remonter en haut du formulaire. */}
      {etat === "succes" && (
        <p role="status" className="rounded-[10px] bg-ok-bg p-4 font-medium text-ok-fg">
          {m.succes}
        </p>
      )}
      {(etat === "trop" || etat === "echec" || etat === "incertain") && (
        <p role="alert" className="rounded-[10px] bg-error-bg p-4 font-medium text-error-fg">
          {{ trop: m.tropDeDemandes, echec: m.echec, incertain: m.incertain }[etat].replace("LinkedIn.", "")}
          <a href={liens.linkedin} className="underline underline-offset-4">
            LinkedIn
          </a>
          .
        </p>
      )}

      <div>
        <button type="submit" className={bouton.principal} disabled={envoiEnCours}>
          {envoiEnCours ? c.envoi : c.envoyer}
        </button>
      </div>
    </form>
  );
}
