import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchCatalog } from "@/lib/catalog";

// K-1854 : un catalogue indisponible au build publiait « Starter, Gratuit » sans rien bloquer.
// `next build` pose NODE_ENV=production : c'est lui qui fabrique ce qui se publie.

const pannes: [string, () => Promise<Response>][] = [
  ["clé refusée (401)", async () => new Response("", { status: 401 })],
  ["back injoignable", async () => { throw new TypeError("fetch failed"); }],
  ["réponse sans données", async () => new Response(JSON.stringify({}), { status: 200 })],
];

function build(showcaseEnv: string | undefined, reponse: () => Promise<Response>) {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SHOWCASE_ENV", showcaseEnv);
  vi.stubEnv("NODE_TLS_REJECT_UNAUTHORIZED", process.env.NODE_TLS_REJECT_UNAUTHORIZED);
  vi.stubGlobal("fetch", vi.fn(reponse));
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("publication : jamais de tarif factice", () => {
  for (const env of ["production", "staging", undefined]) {
    it.each(pannes)(`SHOWCASE_ENV=${env ?? "(absent)"}, %s : le build est refusé`, async (_cas, reponse) => {
      build(env, reponse);
      await expect(fetchCatalog()).rejects.toThrow(/publication refusée/);
    });
  }

  it("un catalogue servi passe tel quel", async () => {
    const data = { packages: [], modules: [] };
    build("production", async () => new Response(JSON.stringify({ data }), { status: 200 }));
    await expect(fetchCatalog()).resolves.toEqual(data);
  });
});

describe("hors publication : le catalogue de repli reste disponible", () => {
  it("SHOWCASE_ENV=development écrit à la main autorise un build de travail", async () => {
    build("development", pannes[0][1]);
    await expect(fetchCatalog()).resolves.toHaveProperty("packages.0.code", "starter");
  });

  it("next dev garde le repli", async () => {
    build(undefined, pannes[0][1]);
    vi.stubEnv("NODE_ENV", "development");
    await expect(fetchCatalog()).resolves.toHaveProperty("packages.0.code", "starter");
  });
});
