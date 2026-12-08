import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchCountries } from "@/lib/catalog";
import { interpretCountriesPayload, FALLBACK_COUNTRY_NAMES } from "@/lib/countries";

function stubFetch(impl: () => Promise<unknown>) {
  vi.stubGlobal("fetch", vi.fn(impl));
}
const okJson = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchCountries", () => {
  it("liste simple : l'état de relecture envoyé par le back n'est ni lu ni rendu (décision du PO du 01/12)", async () => {
    stubFetch(okJson({ data: { countries: [{ name: "France", lawRulesReadTwice: true }, { name: "Togo", lawRulesReadTwice: false }] } }));
    const r = await fetchCountries();
    expect(r.status).toBe("ok");
    expect(r.countries).toEqual(["France", "Togo"]);
  });

  it("liste VIDE (200) : jamais la liste statique", async () => {
    stubFetch(okJson({ data: { countries: [] } }));
    const r = await fetchCountries();
    expect(r.status).toBe("empty");
    expect(r.countries).toEqual([]);
  });

  it("back en erreur (500) : liste statique, erreur journalisée", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    const r = await fetchCountries();
    expect(r.status).toBe("degraded");
    expect(r.countries).toEqual(FALLBACK_COUNTRY_NAMES);
    expect(err).toHaveBeenCalled();
  });

  it("back injoignable (fetch rejette) : même repli, journalisé", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(async () => { throw new Error("ECONNREFUSED"); });
    const r = await fetchCountries();
    expect(r.status).toBe("degraded");
    expect(err).toHaveBeenCalled();
  });

  it("réponse illisible (pas de data.countries) : repli dégradé, pas une liste vide", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(okJson({ data: {} }));
    const r = await fetchCountries();
    expect(r.status).toBe("degraded");
  });
});

describe("interpretCountriesPayload", () => {
  it("ignore les noms vides et les éléments non objets", () => {
    expect(interpretCountriesPayload({ data: { countries: [null, { name: " " }, { name: " Togo " }] } }))
      .toEqual(["Togo"]);
  });
  it("renvoie null quand la forme est illisible", () => {
    expect(interpretCountriesPayload(null)).toBeNull();
    expect(interpretCountriesPayload({ data: { countries: "x" } })).toBeNull();
  });
});
