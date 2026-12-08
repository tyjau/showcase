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

describe("pages Entreprise et Carrières", () => {
  it("n'annoncent aucune statistique tant qu'aucune n'est mesurée", () => {
    for (const f of ["app/[lang]/company/page.tsx", "app/[lang]/careers/page.tsx"]) {
      expect(readFileSync(f, "utf8")).not.toContain(".stats");
    }
    for (const f of ["dictionaries/fr.json", "dictionaries/en.json"]) {
      const d = JSON.parse(readFileSync(f, "utf8"));
      expect(d.companyPage.stats).toBeUndefined();
      expect(d.careersPage.stats).toBeUndefined();
      expect(d.careersPage.lead).not.toMatch(/milliers|thousands/i);
    }
  });
});

describe("offres d'emploi", () => {
  it("n'en publient aucune tant qu'aucun poste n'est réel", () => {
    for (const f of ["dictionaries/fr.json", "dictionaries/en.json"]) {
      const p = JSON.parse(readFileSync(f, "utf8")).careersPage;
      expect(p.jobs).toEqual([]);
      expect(p.rolesNote).toBeUndefined();
      expect(p.noJobs).toMatch(/Aucune offre ouverte|No open positions/);
    }
    // La candidature spontanée reste le chemin pour postuler.
    expect(readFileSync("app/[lang]/careers/page.tsx", "utf8")).toContain("/contact?sujet=candidature`");
  });
});
