import type { Metadata } from "next";
import Link from "next/link";
import { accueil } from "@/content/pages";
import { projets } from "@/content/projets";
import { ProjectCard } from "@/components/projet/ProjectCard";
import { Picture } from "@/components/Picture";
import { IconeCoche } from "@/components/ui/icones";
import { badge, bouton, lienTexte } from "@/components/ui/styles";
import { liens, SITE_NOM } from "@/content/site";
import { metaPage, SITE_URL } from "@/lib/seo";
import { estStage, remplir } from "@/lib/stats";

export const metadata: Metadata = metaPage(accueil.titrePage, accueil.description, "/");

// Données structurées (requirements.md §5) : le site et la personne, seulement ce que les pages affichent.
// Pas d'Organization ni d'Offer : l'entreprise n'est pas encore immatriculée, et les trois offres sont affichées sans prix.
// Jamais d'e-mail : le contact passe par le formulaire (ContactPoint vers /contact/, choix d'Awad du 02/12/2026).
// Bloc de données non exécuté ; « < » échappé pour qu'aucun texte ne puisse fermer la balise.
const personne = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: SITE_NOM, url: `${SITE_URL}/`, inLanguage: "fr" },
    {
      "@type": "Person",
      name: accueil.titre,
      jobTitle: accueil.petitTitre,
      description: accueil.description,
      knowsAbout: [...accueil.technologies, ...accueil.technologiesIA],
      url: `${SITE_URL}/a-propos/`,
      sameAs: [liens.linkedin, liens.github],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "contact",
        url: `${SITE_URL}/contact/`,
        availableLanguage: "fr",
      },
    },
  ],
}).replace(/</g, "\\u003c");

// Accueil (contenus.md §1) : besoin du client, offres, preuves, méthode, contact.
export default function Accueil() {
  const a = accueil;
  // Projets clients d'abord, puis la plateforme réalisée pendant le stage (décision d'Awad du 28/12/2026).
  const realises = projets
    .filter((p) => p.badge === "Projet client")
    .sort((x, y) => Number(estStage(x)) - Number(estStage(y)));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: personne }} />
      {/* WebMCP : outil des agents du navigateur (public/webmcp.js). */}
      <script src="/webmcp.js" async />
      <section aria-labelledby="titre-accueil" className="conteneur py-16">
        <div className="flex flex-col gap-10 md:flex-row md:items-center md:justify-between">
          <div className="max-w-[760px]">
            <h1
              id="titre-accueil"
              className="text-[clamp(34px,5vw,56px)] leading-[1.08] tracking-[-0.03em] text-balance"
            >
              {a.accroche}
            </h1>
            <p className="mt-5 text-[clamp(17px,2vw,20px)] leading-[1.55] text-muted-foreground">{a.sousAccroche}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/contact/" className={bouton.principal}>
                {a.cta}
              </Link>
              {/* Ancre de la même page : lien simple, le Link de Next ne fait pas défiler jusqu'à la section. */}
              <a href="#projets" className={bouton.secondaire}>
                {a.ctaProjets}
              </a>
            </div>
            <p className="mono mt-8 text-[14px] text-foreground">{a.technologies.join(" · ")}</p>
            <p className="mono mt-1 text-[13px] text-muted-foreground">{a.technologiesIA.join(" · ")}</p>
            <p className="mt-4 text-[14px] text-muted-foreground">{a.lieu}</p>
          </div>
          <div className="w-full max-w-[200px] md:max-w-[320px]">
            <Picture
              nom="awad"
              ratio="1:1"
              sizes="(min-width: 768px) 320px, 200px"
              prioritaire
              provisoire={{ libelle: "Photo provisoire", alt: "Portrait d'Awad" }}
            />
          </div>
        </div>
        {/* Preuves vérifiables ; le nombre de projets clients est calculé depuis les données. */}
        <ul className="mt-10 flex flex-col gap-3 border-t border-border pt-6 font-medium md:flex-row md:justify-between">
          {a.preuvesHaut.map((p) => (
            <Coche key={p}>{remplir(p)}</Coche>
          ))}
        </ul>
      </section>

      <section id="offres" aria-labelledby="titre-offres" className="scroll-mt-20 bg-muted py-16">
        <div className="conteneur">
          <h2 id="titre-offres" className="text-[clamp(30px,4vw,40px)]">
            {a.offres.titre}
          </h2>
          <p className="mt-3 max-w-[640px] text-[17px] text-muted-foreground">{a.offres.sousTitre}</p>
          <ul className="mt-10 grid gap-4 wide:grid-cols-3">
            {a.offres.liste.map((o) => (
              <li
                key={o.titre}
                className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-6 shadow-carte"
              >
                <h3 className="text-[22px]">{o.titre}</h3>
                <p className="text-muted-foreground">{o.probleme}</p>
                <p>{o.solution}</p>
                <ul className="flex flex-col gap-3">
                  {o.perimetre.map((x) => (
                    <Coche key={x}>{x}</Coche>
                  ))}
                </ul>
                <dl className="mt-auto flex flex-col gap-2 border-t border-border pt-4 text-[15px]">
                  <div>
                    <dt className="inline font-semibold">Résultat&nbsp;: </dt>
                    <dd className="inline">{o.resultat}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold">Format&nbsp;: </dt>
                    <dd className="inline">{o.format}</dd>
                  </div>
                </dl>
                <Link href={o.lien} className={`${bouton.secondaire} self-start`}>
                  {a.offres.bouton}
                  <span className="sr-only">&nbsp;: {o.titre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="projets" aria-labelledby="titre-projets" className="conteneur scroll-mt-20 py-16">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[720px]">
            <h2 id="titre-projets" className="text-[clamp(30px,4vw,40px)]">
              {a.projets.titre}
            </h2>
            <p className="mt-3 text-[17px] text-muted-foreground">{remplir(a.projets.sousTitre)}</p>
          </div>
          <Link href="/projets/" className={`${lienTexte} shrink-0`}>
            {a.projets.lien}
          </Link>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-2 wide:grid-cols-3">
          {realises.map((p) => (
            <ProjectCard key={p.slug} projet={p} etude />
          ))}
        </div>
      </section>

      <section id="agents-ia" aria-labelledby="titre-ia" className="scroll-mt-20 bg-muted py-16">
        <div className="conteneur">
          <h2 id="titre-ia" className="text-[clamp(30px,4vw,40px)]">
            {a.ia.titre}
          </h2>
          <p className="mt-3 max-w-[720px] text-[17px] text-muted-foreground">{a.ia.texte}</p>
          <ul className="mt-10 grid gap-4 wide:grid-cols-3">
            {a.ia.niveaux.map((n) => (
              <li
                key={n.titre}
                className="flex flex-col items-start gap-3 rounded-[16px] border border-border bg-card p-6"
              >
                <span className={badge}>{n.niveau}</span>
                <h3 className="text-[20px]">{n.titre}</h3>
                <p className="text-muted-foreground">{n.texte}</p>
                {n.lien && (
                  <a href={n.lien.url} className={`${lienTexte} mt-auto`}>
                    {n.lien.texte}
                  </a>
                )}
              </li>
            ))}
          </ul>
          <h3 className="mt-10 text-[22px]">{a.ia.besoinsTitre}</h3>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {a.ia.besoins.map((b) => (
              <Coche key={b}>{b}</Coche>
            ))}
          </ul>
          <p className="mt-6 max-w-[720px] text-[15px] text-muted-foreground">{a.ia.transparence}</p>
          <Link href="/contact/?demande=automatiser" className={`${bouton.secondaire} mt-6`}>
            {a.ia.bouton}
          </Link>
        </div>
      </section>

      <section id="methode" aria-labelledby="titre-methode" className="conteneur scroll-mt-20 py-16">
        <h2 id="titre-methode" className="text-[clamp(30px,4vw,40px)]">
          {a.methode.titre}
        </h2>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 wide:grid-cols-4">
          {a.methode.etapes.map((e, i) => (
            <li key={e.titre} className="border-t-[3px] border-t-primary pt-4">
              <span aria-hidden="true" className="mono text-[14px] font-semibold text-primary">
                {i + 1}
              </span>
              <h3 className="mt-1 text-[20px]">{e.titre}</h3>
              <p className="mt-2 text-muted-foreground">{e.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="titre-contact" className="border-t border-border py-16">
        <div className="conteneur flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-[640px]">
            <h2 id="titre-contact" className="text-[clamp(30px,4vw,40px)]">
              {a.contact.titre}
            </h2>
            <p className="mt-3 text-[17px] text-muted-foreground">{a.contact.texte}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            <Link href="/contact/" className={bouton.principal}>
              {a.cta}
            </Link>
            <p className="text-[14px] text-muted-foreground">{a.contact.delai}</p>
          </div>
        </div>
      </section>
    </>
  );
}

function Coche({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 text-primary">
        <IconeCoche />
      </span>
      {children}
    </li>
  );
}
