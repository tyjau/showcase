import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * K-269 -- l ABSENCE de la mention « regles en cours de relecture » sur le site public.
 *
 * Decision du PO du 01/12 : la relecture d un referentiel pays est INTERNE, le site ne la montre ni ne la filtre.
 * Le commit 6084be894c a retire la mention (texte d aide, etiquette « en cours de relecture », note de degradation) ;
 * tests/unit/countries.test.ts garde que le back n est pas lu. Rien ne gardait que la MENTION ne REVIENNE pas dans
 * les textes : ce banc la garde, dans les deux dictionnaires et dans les composants qui affichent la liste des pays.
 */
const RACINE = join(__dirname, "..", "..");

// Une chaine du dictionnaire ou d un composant qui dit qu un pays est « en cours de relecture » / « under review ».
const MENTION = /(en cours de relecture|rules? under review|under review)/i;

function textes(valeur: unknown, chemin = ""): Array<[string, string]> {
  if (typeof valeur === "string") return [[chemin, valeur]];
  if (valeur && typeof valeur === "object") {
    return Object.entries(valeur).flatMap(([k, v]) => textes(v, chemin ? `${chemin}.${k}` : k));
  }
  return [];
}

function fichiers(dossier: string, ext: RegExp): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin, ext) : ext.test(nom) ? [chemin] : [];
  });
}

describe("K-269 : la mention « en cours de relecture » ne revient pas sur le site", () => {
  for (const langue of ["fr", "en"]) {
    it(`dictionnaire ${langue} : aucune chaine ne dit qu un pays est en cours de relecture`, () => {
      const dico = JSON.parse(readFileSync(join(RACINE, "dictionaries", `${langue}.json`), "utf8"));
      const trouvees = textes(dico).filter(([, t]) => MENTION.test(t)).map(([c]) => c);
      expect(trouvees).toEqual([]);
    });
  }

  it("dictionnaires : les cles retirees (countryHelp, countryUnderReview, countriesDegradedNote) ne reviennent pas", () => {
    for (const langue of ["fr", "en"]) {
      const brut = readFileSync(join(RACINE, "dictionaries", `${langue}.json`), "utf8");
      for (const cle of ["countryUnderReview", "countriesDegradedNote", "countryHelp"]) {
        expect(brut.includes(`"${cle}"`), `${langue}.json porte « ${cle} »`).toBe(false);
      }
    }
  });

  it("composants : aucun ne rend l etat de relecture envoye par le back (lawRulesReadTwice)", () => {
    const sources = [...fichiers(join(RACINE, "components"), /\.tsx$/), ...fichiers(join(RACINE, "app"), /\.tsx$/)];
    expect(sources.length).toBeGreaterThan(0);
    const fautifs = sources.filter((f) => /lawRulesReadTwice|countryUnderReview/.test(readFileSync(f, "utf8")));
    expect(fautifs).toEqual([]);
  });
});
