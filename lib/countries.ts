/**
 * Pays proposés à l'inscription : interprétation PURE de la réponse du back
 * (`auth.php?c=countries`), sans réseau ni dépendance, pour être testable seule.
 */

/**
 * - ok : le back a répondu, la liste est la sienne ;
 * - empty : le back a répondu 200 avec une liste vide — aucun pays n'est proposé, rien n'est inventé ;
 * - degraded : le back est injoignable, en erreur ou illisible — liste statique de secours.
 *
 * L'état de relecture des référentiels est interne (décision du PO du 01/12) : le site n'en lit ni n'en montre rien.
 */
export type CountriesStatus = "ok" | "empty" | "degraded";
export type CountriesResult = { status: CountriesStatus; countries: string[] };

/** Liste statique de secours (noms français, triés). N'est JAMAIS « les pays couverts ». */
export const FALLBACK_COUNTRY_NAMES: string[] = [
  "Allemagne", "Belgique", "Bénin", "Burkina Faso", "Cameroun", "Centrafrique",
  "Comores", "Congo-Brazzaville", "Côte d'Ivoire", "Espagne", "France", "Gabon",
  "Guinée", "Guinée Équatoriale", "Guinée-Bissau", "Italie", "Luxembourg", "Mali",
  "Niger", "Pays-Bas", "Portugal", "Sénégal", "Suisse", "Togo",
];

/**
 * Lit `data.countries[]`. Renvoie `null` si la forme est illisible (pas un tableau), `[]` pour une liste vide.
 */
export function interpretCountriesPayload(json: unknown): string[] | null {
  const data = (json as { data?: { countries?: unknown } } | null | undefined)?.data;
  const raw = data?.countries;
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!name) continue;
    out.push(name);
  }
  return out;
}

export function degradedResult(): CountriesResult {
  return {
    status: "degraded",
    countries: [...FALLBACK_COUNTRY_NAMES],
  };
}

/** Choisit entre « ok », « empty » et « degraded » à partir de la réponse du back. */
export function resultFromPayload(json: unknown): CountriesResult {
  const list = interpretCountriesPayload(json);
  if (list === null) return degradedResult();
  return list.length ? { status: "ok", countries: list } : { status: "empty", countries: [] };
}
