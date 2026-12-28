// Textes des pages. Règles et décisions : docs/contenus.md, « Mise à jour du 28/12/2026 » (règle R8).
import { CTA } from "@/content/site";

export const accueil = {
  titrePage: "Développeur FullStack TypeScript freelance — Awad Dev",
  description:
    "Développeur FullStack TypeScript freelance : applications web sur mesure, reprise de code et renfort d'équipe. Paris / Île-de-France et full remote en France.",
  petitTitre: "Développeur FullStack TypeScript freelance",
  titre: "Awad",
  technologies: ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL"],
  // Expertise complémentaire, jamais mise au même niveau que le FullStack (28/12/2026).
  technologiesIA: ["Agents IA", "MCP", "Workflows d'agents", "Agent Harness Engineering"],
  presentation:
    "Je conçois, développe et mets en ligne des applications web complètes : de l'interface au serveur et à la base de données, avec des tests et un déploiement automatique.",
  // Portfolio tourné vers les missions freelance (décision d'Awad du 28/12/2026).
  accroche: "Je conçois et développe des applications web fiables, performantes et prêtes pour la production.",
  sousAccroche: "Développeur FullStack TypeScript, avec une expertise complémentaire en ingénierie d'agents IA.",
  // Preuves du premier écran ; {clients} est calculé, stage exclu.
  preuvesHaut: [
    "{clients} projets clients à visiter en ligne",
    "Code consultable sur GitHub",
    "Tests automatisés et intégration continue",
  ],
  disponibilite: "Missions freelance : forfait, TJM ou renfort d'équipe",
  // Zones d'intervention, jamais un lieu de résidence (décision d'Awad du 28/12/2026).
  lieu: "Interventions à Paris / Île-de-France · Full remote partout en France · Mobilité nationale",
  cta: CTA,
  ctaProjets: "Voir les projets réalisés",
  offres: {
    titre: "Trois façons de travailler ensemble",
    sousTitre: "Créer, fiabiliser ou renforcer : on part de votre besoin, pas d'une liste de technologies.",
    liste: [
      {
        titre: "Créer votre application web",
        probleme: "Vous avez une idée ou un processus à outiller, et il vous faut une première version utilisable.",
        solution:
          "Je conçois et développe votre MVP ou votre application sur mesure, de l'interface à la base de données.",
        perimetre: [
          "Interface React ou Next.js, API et base de données",
          "Comptes, rôles et back-office",
          "Tests, intégration continue et mise en ligne",
        ],
        resultat: "Une application en ligne, que vous pouvez utiliser et faire évoluer.",
        format: "Forfait sur un périmètre défini, ou TJM",
        lien: "/contact/?demande=construire",
      },
      {
        titre: "Fiabiliser ou reprendre l'existant",
        probleme: "Votre application est lente ou fragile, ou la personne qui l'a développée n'est plus disponible.",
        solution: "J'analyse le code, je traite d'abord les risques, puis je corrige et j'améliore par étapes.",
        perimetre: [
          "Diagnostic du code, de la sécurité et des performances",
          "Corrections, réorganisation du code et ajout de tests",
          "Mises à jour, intégration continue et déploiement",
        ],
        resultat: "Un code corrigé et testé, que votre équipe peut reprendre.",
        format: "Diagnostic, puis forfait ou TJM",
        lien: "/contact/?demande=corriger",
      },
      {
        titre: "Renforcer votre équipe",
        probleme: "Votre équipe a besoin d'un développeur TypeScript pour faire avancer le produit.",
        solution: "Je prends en charge des fonctionnalités complètes, dans vos outils et selon vos conventions.",
        perimetre: [
          "Développement React, Next.js et Node.js",
          "Tests, revues de code et pull requests",
          "Correction de bugs et reprise de code existant",
        ],
        resultat: "Des fonctionnalités relues, testées et prêtes à être intégrées.",
        format: "TJM, à distance ou sur site",
        lien: "/contact/?demande=renforcer",
      },
    ],
    bouton: "Parler de ce besoin",
  },
  projets: {
    titre: "Projets réalisés",
    sousTitre:
      "{clients} projets clients, puis une plateforme réalisée pendant mon stage chez ACCORTEM. Pour chacun : un défi, la solution retenue et le site à visiter.",
    lien: "Voir tous les projets",
  },
  // Chaque niveau de preuve est nommé : pratique, laboratoire, prototype. Aucun agent livré à un client à ce jour.
  // Sources : dépôt public agent-harness-lab (code et CI relus le 28/12/2026) et ce portfolio.
  ia: {
    titre: "AI Agent Engineering, en complément",
    texte:
      "Un agent IA peut annoncer une réussite et s'être trompé. Je travaille sur ce qui l'encadre : des règles, des limites et des contrôles fondés sur ce qui s'est réellement passé.",
    niveaux: [
      {
        niveau: "Pratique",
        titre: "Workflows encadrés",
        texte:
          "Pour mes propres besoins, j'organise des agents aux rôles séparés avec Claude Code : outils reliés par MCP, permissions limitées, garde-fous automatiques et journal des actions.",
      },
      {
        niveau: "Laboratoire",
        titre: "Agent Harness Lab",
        texte:
          "Un évaluateur déterministe en TypeScript strict : il valide les données, puis rend un verdict fondé sur des preuves. Une donnée manquante n'est jamais comptée comme une réussite. Il n'exécute pas encore d'agent.",
        lien: { texte: "Voir le code du laboratoire", url: "https://github.com/AwadAhmedDev/agent-harness-lab" },
      },
      {
        niveau: "Prototype en ligne",
        titre: "Un site lisible par les agents",
        texte:
          "Ce portfolio propose un outil WebMCP en lecture seule et un résumé llms.txt. Un contrôle automatique vérifie qu'ils sont bien servis après chaque mise en ligne.",
      },
    ],
    besoinsTitre: "Ce que nous pouvons étudier ensemble",
    besoins: [
      "Automatiser une tâche répétitive, avec une validation humaine",
      "Encadrer des agents de développement : règles, permissions, contrôles",
      "Mesurer la fiabilité d'un agent avant de lui confier plus",
      "Relier un agent à vos outils, par API ou MCP",
    ],
    transparence:
      "En toute transparence : ces travaux sont personnels. Je n'ai pas encore livré d'agent IA en production chez un client.",
    bouton: "Parler d'une automatisation",
  },
  methode: {
    titre: "Comment se déroule une mission",
    etapes: [
      {
        titre: "Appel de cadrage",
        texte: "20 à 30 minutes pour comprendre votre besoin, vos contraintes et vos priorités.",
      },
      {
        titre: "Proposition et périmètre",
        texte: "Une solution, un périmètre et un format de collaboration, par écrit.",
      },
      {
        titre: "Développement itératif",
        texte: "Le travail avance par étapes, que vous pouvez tester et commenter.",
      },
      {
        titre: "Mise en production et passation",
        texte: "Mise en ligne, puis transmission du code et des accès.",
      },
    ],
  },
  contact: {
    titre: "Parlons de votre mission",
    texte:
      "Décrivez-moi votre besoin. Je vous répondrai pour organiser un premier échange de cadrage et déterminer les prochaines étapes.",
    delai: "Réponse sous 24 à 48 h",
  },
};

export const pageProjets = {
  titrePage: "Projets — Awad Dev",
  description:
    "Six projets web : deux projets clients, une plateforme réalisée en stage, un template SaaS et deux projets de formation. Technologies, rôle et preuves de qualité.",
  titre: "Mes projets",
  intro:
    "Deux projets clients, une plateforme réalisée pendant un stage, un projet personnel et deux projets de formation. Pour chacun : ce qu'il fait, mon rôle et ce qui prouve sa qualité.",
  bas: "Un projet en tête ?",
};

export const aPropos = {
  titrePage: "À propos — Awad Dev, développeur FullStack TypeScript freelance",
  description:
    "Awad, développeur FullStack TypeScript freelance : sa façon de travailler, ses compétences et son parcours. Paris / Île-de-France et full remote en France.",
  // Refonte du 26/11/2026 (texte proposé par Awad, adapté) : chaque promesse a une preuve vérifiable.
  surtitre: "À propos",
  titre: "Je transforme un besoin en application web qui fonctionne.",
  presentation: [
    "Je suis Awad, développeur FullStack TypeScript freelance (React, Next.js, Node.js). J'interviens à Paris et en Île-de-France, et à distance partout en France. Je conçois des applications web sur mesure, de la base de données jusqu'à l'écran de vos utilisateurs.",
    "Mon objectif : allier rigueur technique et vision business. Avant d'écrire du code, je cherche à comprendre ce que le produit doit apporter, puis je livre une solution solide qui répond précisément au besoin.",
    "Titulaire du titre professionnel Développeur web et web mobile (Simplon.co, 2026), j'ai réalisé {clients} projets clients, en ligne aujourd'hui, et une plateforme pendant mon stage chez ACCORTEM.",
  ],
  garantiesTitre: "Ma façon de travailler",
  garantiesSousTitre: "Les mêmes principes sur chaque mission.",
  garanties: [
    {
      titre: "Une maîtrise de bout en bout",
      texte:
        "Je prends en charge une fonctionnalité entière : base de données, API, serveur, puis une interface fluide et agréable sur tous les écrans.",
      preuve: "{clients} projets clients en ligne, que vous pouvez visiter",
    },
    {
      titre: "Vos objectifs avant la technique",
      texte:
        "Je traduis vos objectifs en fonctionnalités concrètes et je choisis la solution la plus simple qui répond au besoin.",
      preuve: "Chaque fiche projet part du besoin du client : contexte, défis et solutions",
    },
    {
      titre: "Fiabilité et transparence",
      texte: "Code propre et versionné avec Git, tests automatisés, intégration continue.",
      preuve: "Les tests et contrôles de chaque projet sont détaillés dans sa fiche",
    },
  ],
  aideTitre: "Comment je peux vous aider",
  aide: [
    {
      pour: "Équipes techniques et agences",
      contrat: "Renfort au TJM",
      points: [
        "Je m'intègre dans votre équipe : je lis le code existant et je respecte vos conventions.",
        "Je propose des choix d'architecture argumentés (React, Next.js, Node.js, TypeScript).",
        "Je développe des fonctionnalités complètes en autonomie, testées avant la mise en ligne.",
      ],
      bouton: CTA,
      lien: "/contact/?demande=renforcer",
    },
    {
      pour: "Entreprises, startups et porteurs de projet",
      contrat: "Forfait ou TJM",
      points: [
        "Un MVP (première version de votre produit) pour tester votre marché rapidement.",
        "La reprise, la correction ou la refonte d'une application existante.",
        "L'amélioration de la vitesse et du référencement de votre site.",
      ],
      bouton: "Parler de votre projet",
      lien: "/contact/?demande=construire",
    },
  ],
  competencesTitre: "Compétences",
  competences: [
    { titre: "Interface (front-end)", liste: ["React", "TypeScript", "Next.js", "Vite", "Tailwind CSS", "shadcn/ui"] },
    {
      titre: "Serveur et API (back-end)",
      liste: ["Node.js", "Express", "Zod", "JWT", "Better Auth", "Resend", "Stripe (mode test)"],
    },
    {
      titre: "Données",
      liste: ["PostgreSQL", "MySQL", "Prisma", "Supabase (Row Level Security, Edge Functions)", "Cloudflare R2"],
    },
    {
      titre: "Qualité et sécurité",
      liste: ["Vitest", "Supertest", "Playwright", "Dependabot", "Cloudflare Turnstile"],
    },
    { titre: "Mise en ligne", liste: ["Git et GitHub", "GitHub Actions", "Docker", "Caddy", "Hostinger"] },
    { titre: "Outils d'IA", liste: ["Claude Code", "Claude Design", "ChatGPT"] },
  ],
  competencesNote:
    "Hors outils d'IA, je n'affiche que des technologies utilisées dans des projets que vous pouvez consulter.",
  ia: "J'utilise ces outils d'IA pour concevoir, relire le code et écrire des tests. Je relis, je teste et je reste responsable de tout ce que je livre. En parallèle, mon laboratoire public, Agent Harness Lab, étudie l'évaluation des agents de développement.",
  parcoursTitre: "Parcours",
  rappel: "Une mission à cadrer ? Parlons-en.",
  formation: {
    titre: "Titre professionnel « Développeur web et web mobile » — Simplon.co, obtenu en 2026",
    dates: "septembre 2025 – avril 2026",
    dateDebut: "2025-09",
  },
  // Étapes de la frise en plus du titre professionnel et des projets, dans l'ordre chronologique (date de début) ;
  // la page les mêle aux autres étapes en triant par date de début (lib/frise.ts) :
  // formations complémentaires du CV (28/11/2026) et stage chez ACCORTEM (période février 2026 – mai 2026 confirmée par Awad le 29/11/2026,
  // mois et années seulement ; à ne pas confondre avec le début du projet I Make My World, mars 2026).
  chronologie: [
    {
      date: "2024",
      dateDebut: "2024-01",
      titre: "Marketing digital : SEO, analytics, stratégie de contenu — Certification Google Atelier Numérique",
    },
    {
      date: "2025",
      dateDebut: "2025-01",
      titre: "Gérer un projet avec les méthodes agiles (Scrum, Kanban) — Simplon.co",
    },
    {
      date: "février 2026 – mai 2026",
      dateDebut: "2026-02",
      titre: "Stage chez ACCORTEM — seul développeur d'I Make My World",
    },
  ],
  // Parcours daté, relié aux fiches (design.md §2).
  parcours: [
    {
      date: "Décembre 2025",
      dateDebut: "2025-12",
      projets: [
        { slug: "solidays", note: "formation, en équipe de 3" },
        { slug: "emateriel", note: "formation" },
      ],
    },
    {
      date: "Mars 2026",
      dateDebut: "2026-03",
      projets: [{ slug: "i-make-my-world", note: "client, stage chez ACCORTEM" }],
    },
    {
      date: "Juin 2026",
      dateDebut: "2026-06",
      projets: [
        { slug: "repatek", note: "client" },
        { slug: "plateforme-editoriale", note: "client" },
      ],
    },
    { date: "Octobre 2026", dateDebut: "2026-10", projets: [{ slug: "template-nextjs", note: "personnel" }] },
  ],
};

export const contact = {
  titrePage: "Contact — Awad Dev",
  description:
    "Décrivez votre besoin à Awad, développeur FullStack TypeScript freelance : création, reprise, automatisation ou renfort d'équipe. Réponse sous 24 à 48 h.",
  titre: CTA,
  intro:
    "Décrivez-moi votre besoin. Je vous répondrai pour organiser un premier échange de cadrage et déterminer les prochaines étapes.",
  moyens: "Pour me joindre : ce formulaire ou LinkedIn.",
  // Page refaite le 25/11/2026 (demande d'Awad) : repères, étapes et formulaire dans une carte.
  reperes: [
    { titre: "Réponse", texte: "Sous 24 à 48 h" },
    { titre: "Missions", texte: "Forfait, TJM ou renfort d'équipe" },
    { titre: "Zones", texte: "Paris / Île-de-France, full remote en France, mobilité nationale selon la mission" },
  ],
  etapes: {
    titre: "Comment ça se passe",
    liste: [
      "Vous m'écrivez avec ce formulaire ou sur LinkedIn.",
      "Je vous réponds sous 24 à 48 h.",
      "Nous organisons un appel de cadrage de 20 à 30 minutes.",
    ],
  },
  formulaireTitre: "Envoyer un message",
  champs: {
    nom: "Votre nom",
    email: "Votre adresse e-mail",
    emailAide: "Pour que je puisse vous répondre.",
    telephone: "Votre téléphone",
    telephoneAide: "Facultatif. Exemple : 06 39 98 00 00 ou +33 6 39 98 00 00.",
    demande: "Votre besoin",
    demandes: ["Construire", "Corriger", "Optimiser", "Automatiser", "Intégrer", "Renforcer", "Autre"],
    message: "Décrivez votre besoin",
    messageAide: "Entre 20 et 3 000 caractères.",
    accord: "J'accepte que mes données servent uniquement à répondre à ma demande.",
    accordLien: "En savoir plus",
    envoyer: "Envoyer le message",
    envoi: "Envoi en cours…",
    obligatoire: "(obligatoire)",
  },
  messages: {
    succes: "Merci, votre message est bien envoyé. Je vous réponds sous 24 à 48 h.",
    vide: "Ce champ est obligatoire.",
    refuse: "Ce champ n'a pas été accepté. Vérifiez-le, puis renvoyez le formulaire.",
    emailInvalide: "Cette adresse e-mail ne semble pas valide.",
    telephoneInvalide: "Ce numéro ne semble pas valide. Exemple : 06 39 98 00 00.",
    tropCourt: "Votre message doit contenir au moins 20 caractères.",
    tropLong: "Votre message ne doit pas dépasser 3 000 caractères.",
    accord: "Merci de cocher la case pour que je puisse vous répondre.",
    tropDeDemandes:
      "Votre message n'est pas parti : trop d'envois ont été reçus récemment. Réessayez plus tard, ou écrivez-moi sur LinkedIn.",
    echec: "Le message n'a pas pu être envoyé. Réessayez, ou écrivez-moi sur LinkedIn.",
    incertain: "L'envoi de votre message n'est pas confirmé. Réessayez dans une minute, ou écrivez-moi sur LinkedIn.",
  },
  sansJs: "Le formulaire a besoin de JavaScript. Vous pouvez aussi m'écrire sur LinkedIn.",
};

export const page404 = {
  titrePage: "Page introuvable — Awad Dev",
  titre: "Cette page n'existe pas.",
  texte: "L'adresse est peut-être mal écrite, ou la page a été déplacée.",
};

// Mentions légales (contenus.md §6, décision A11). La note interne sur l'adresse de Hostinger n'est pas affichée ;
// adresse revérifiée le 23/11/2026 dans les conditions d'utilisation de Hostinger.
export const mentions = {
  titrePage: "Mentions légales — Awad Dev",
  description: "Éditeur, hébergeur et traitement des données personnelles du portfolio Awad Dev.",
  titre: "Mentions légales",
  editeur: {
    titre: "Éditeur du site",
    avant: "Awad Ahmed, particulier. Contact : par le ",
    lien: "formulaire de contact",
    apres: ".",
  },
  hebergeur: {
    titre: "Hébergeur",
    avant: "Hostinger International Ltd, 61 Lordou Vironos Street, 6023 Larnaca, Chypre — ",
    lien: "www.hostinger.fr",
    url: "https://www.hostinger.fr",
    apres: ".",
  },
  donnees: {
    titre: "Données personnelles (formulaire de contact)",
    elements: [
      "Données collectées : nom, adresse e-mail, téléphone (facultatif), type de besoin, message.",
      "But : uniquement répondre à votre demande.",
      "Base : votre accord, donné en cochant la case du formulaire.",
      "Destinataire : Awad Ahmed. Le message est transmis par le service d'envoi d'e-mails Resend.",
      "Durée de conservation : **12 mois** après le dernier échange, puis suppression.",
      "Protection contre les abus : pour limiter les envois répétés et éviter les doublons, le serveur calcule, avec une clé secrète, une empreinte de votre adresse IP (ou de votre réseau en IPv6) et une empreinte de votre message. Ce mécanisme n'enregistre ni l'adresse IP ni le message en clair. L'empreinte de l'adresse IP est conservée 24 heures et celle du message 2 heures ; passé ces délais, elles sont supprimées automatiquement à la prochaine utilisation du formulaire. Base : intérêt légitime à protéger ce formulaire contre les abus.",
      "Transfert hors de l'Union européenne : Resend est une société américaine ; les messages peuvent donc transiter par des serveurs situés hors de l'Union européenne.",
    ],
    droits: {
      avant:
        "Vos droits : accès, rectification, effacement et opposition, en écrivant par le formulaire de contact. Vous pouvez aussi déposer une réclamation auprès de la CNIL (",
      lien: "cnil.fr",
      url: "https://www.cnil.fr",
      apres: ").",
    },
  },
  cookies: {
    titre: "Cookies",
    texte:
      "Ce site n'utilise aucun cookie ni outil de mesure d'audience. Votre choix de thème clair ou sombre est gardé dans votre navigateur, uniquement sur votre appareil.",
  },
  propriete: {
    titre: "Propriété",
    texte:
      "Les textes et le code de ce site sont ceux d'Awad ; les captures d'écran montrent des sites qu'il a réalisés.",
  },
};
