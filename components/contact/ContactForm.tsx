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

type Etat = "normal" | "envoi" | "succes" | "trop" | "echec";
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
// Durée de remplissage, lue seulement au moment de l'envoi (dans le gestionnaire, jamais au rendu).
// performance.now() ne dépend pas de l'heure de l'ordinateur ; arrondi, car le serveur attend un entier.
const depuis = (debut: number) => Math.round(performance.now() - debut);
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

// Formulaire de contact : 6 états (design.md §5.3), envoi en JSON vers /contact.php (architecture.md §6.1).
export function ContactForm() {
  const [champs, setChamps] = useState<Saisie>(VIDE);
  const [demandeChoisie, setDemandeChoisie] = useState<string | null>(null);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [etat, setEtat] = useState<Etat>("normal");
  const ouverture = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const demandeAdresse = useSyncExternalStore(sansAbonnement, demandeDeLAdresse, auBuild);
  const saisie: Saisie = { ...champs, demande: demandeChoisie ?? demandeAdresse };

  useEffect(() => {
    ouverture.current = performance.now(); // temps minimum de remplissage contrôlé par le serveur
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

  async function envoyer(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const e = valider(saisie);
    setErreurs(e);
    if (allerALaPremiere(e)) return setEtat("normal");
    setEtat("envoi");
    const piege = (formRef.current?.elements.namedItem("site_web") as HTMLInputElement | null)?.value ?? "";
    // Le serveur écarte sans le dire un envoi trop rapide (robots) : on attend, pour ne perdre aucun vrai message.
    const attente = DUREE_MIN_MS - depuis(ouverture.current);
    if (attente > 0) await new Promise((fin) => setTimeout(fin, attente + 50));
    try {
      const rep = await fetch("/contact.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...saisie, site_web: piege, duree: depuis(ouverture.current) }),
      });
      const corps = (await rep.json().catch(() => null)) as { ok?: boolean; champs?: Champ[] } | null;
      // Champ caché rempli (extension du navigateur) ou réponse qui ne vient pas du script : rien n'a été envoyé.
      if (rep.ok && (piege || corps?.ok !== true)) setEtat("echec");
      else if (rep.ok) {
        setChamps(VIDE);
        setDemandeChoisie("");
        setEtat("succes");
      } else if (rep.status === 429) setEtat("trop");
      else if (rep.status === 422) {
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
      setEtat("echec");
    }
  }

  const aide = (k: Champ, texteAide?: string) => {
    const ids = [texteAide && `${k}-aide`, erreurs[k] && `${k}-erreur`].filter(Boolean).join(" ");
    return ids || undefined;
  };

  return (
    <form ref={formRef} onSubmit={envoyer} noValidate aria-busy={envoiEnCours} className="flex flex-col gap-6">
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
      {(etat === "trop" || etat === "echec") && (
        <p role="alert" className="rounded-[10px] bg-error-bg p-4 font-medium text-error-fg">
          {(etat === "trop" ? m.tropDeDemandes : m.echec).replace("LinkedIn.", "")}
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
