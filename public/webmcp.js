// WebMCP, outil d'agent dans le navigateur (pas un serveur MCP) : renvoie /llms.txt, public. Commentaires courts (budget JS).
(function () {
  var m = navigator.modelContext;
  if (!m || typeof m.registerTool != "function") return;
  try {
    // registerTool renvoie une Promise : un doublon la rejette (InvalidStateError), sans effet sur la page.
    Promise.resolve(
      m.registerTool({
        name: "lister_projets",
        description: "Projets, pages et liens d'Awad Dev, développeur FullStack TypeScript, en Markdown. Sans paramètre.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        // Entrée ignorée : l'outil n'a aucun paramètre et ne lit que ce fichier public.
        execute: function () {
          return fetch("/llms.txt", { credentials: "omit" }).then(function (r) {
            if (!r.ok) throw new Error("llms.txt indisponible");
            return r.text();
          });
        },
      }),
    ).catch(function () {});
  } catch {
    // ancienne version de l'API, qui lève une exception au lieu de rejeter
  }
})();
