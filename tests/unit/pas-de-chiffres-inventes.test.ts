// La page « État des services » affichait des disponibilités et des incidents écrits en dur : elle reste retirée
// tant qu'aucune mesure réelle ne l'alimente.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";

describe("état des services", () => {
  it("n'est ni publié ni lié tant qu'il n'est pas mesuré", () => {
    expect(existsSync("app/[lang]/status")).toBe(false);
    for (const f of ["components/site-footer.tsx", "app/[lang]/trust/page.tsx"]) {
      expect(readFileSync(f, "utf8")).not.toContain("/status`");
    }
    for (const f of ["dictionaries/fr.json", "dictionaries/en.json"]) {
      expect(JSON.parse(readFileSync(f, "utf8")).statusPage).toBeUndefined();
    }
  });
});

describe("preuve sociale", () => {
  it("ne revient que signée : ni bloc, ni clients, ni témoignages inventés", () => {
    expect(readFileSync("app/[lang]/page.tsx", "utf8")).not.toContain("SocialProof");
    for (const f of ["dictionaries/fr.json", "dictionaries/en.json"]) {
      expect(JSON.parse(readFileSync(f, "utf8")).socialProof).toBeUndefined();
    }
  });
});
