import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// public/webmcp.js est servi tel quel : on l'exécute avec un faux navigator et un faux fetch.
const source = readFileSync("public/webmcp.js", "utf8");
type Outil = {
  name: string;
  inputSchema: object;
  annotations: { readOnlyHint: boolean };
  execute: (entree?: object) => Promise<string>;
};
const lancer = (navigator: object, fetch: unknown = vi.fn()) =>
  new Function("navigator", "fetch", source)(navigator, fetch);

describe("outil WebMCP (public/webmcp.js)", () => {
  it("ne fait rien sans navigator.modelContext", () => {
    expect(() => lancer({})).not.toThrow();
    expect(() => lancer({ modelContext: {} })).not.toThrow();
  });

  it("enregistre un seul outil, en lecture seule, sans paramètre", () => {
    const registerTool = vi.fn().mockResolvedValue(undefined);
    lancer({ modelContext: { registerTool } });
    expect(registerTool).toHaveBeenCalledTimes(1);
    const outil: Outil = registerTool.mock.lastCall![0];
    expect(outil.name).toBe("lister_projets");
    expect(outil.inputSchema).toEqual({ type: "object", properties: {}, additionalProperties: false });
    expect(outil.annotations.readOnlyHint).toBe(true);
  });

  it("un doublon (Promise rejetée ou exception) n'interrompt pas la page", async () => {
    const rejet = vi.fn().mockReturnValue(Promise.reject(new Error("InvalidStateError")));
    expect(() => lancer({ modelContext: { registerTool: rejet } })).not.toThrow();
    const exception = vi.fn(() => {
      throw new Error("ancienne API");
    });
    expect(() => lancer({ modelContext: { registerTool: exception } })).not.toThrow();
    await new Promise((r) => setTimeout(r)); // un rejet non géré ferait échouer Vitest
  });

  it("execute lit /llms.txt sans cookies, ignore l'entrée et signale une erreur HTTP", async () => {
    const registerTool = vi.fn().mockResolvedValue(undefined);
    const fetch = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve("# Awad Dev") });
    lancer({ modelContext: { registerTool } }, fetch);
    const outil: Outil = registerTool.mock.lastCall![0];
    await expect(outil.execute({ url: "https://ailleurs.example/" })).resolves.toBe("# Awad Dev");
    expect(fetch).toHaveBeenCalledWith("/llms.txt", { credentials: "omit" });

    fetch.mockResolvedValue({ ok: false, text: () => Promise.resolve("") });
    await expect(outil.execute()).rejects.toThrow("llms.txt indisponible");
  });
});
