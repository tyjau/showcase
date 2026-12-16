import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import CompanyPage from "../../app/[lang]/company/page";
import CareersPage from "../../app/[lang]/careers/page";

vi.mock("next/navigation", () => ({ usePathname: () => "/fr", useRouter: () => ({ push: () => {} }), useSearchParams: () => new URLSearchParams() }));

// Les pages sont RENDUES, puis on lit ce que le visiteur voit.
async function texte(Page: (p: { params: Promise<{ lang: string }> }) => Promise<unknown>, lang: string) {
  const arbre = (await Page({ params: Promise.resolve({ lang }) })) as Parameters<typeof renderToStaticMarkup>[0];
  return renderToStaticMarkup(createElement("div", null, arbre)).replace(/<[^>]+>/g, " ");
}

const CHIFFRES = /1\s?200\+|1,200\+|38 pays|38 countries|300\s?000\+|300,000\+|99[,.]9\s?%|85\+|Glassdoor|milliers d|thousands of/i;

describe("K-2304 : les pages Entreprise et Carrières n'affichent aucun chiffre inventé", () => {
  for (const lang of ["fr", "en"]) {
    it(`Entreprise (${lang})`, async () => {
      const t = await texte(CompanyPage, lang);
      expect(t.length).toBeGreaterThan(200);
      expect(t).not.toMatch(CHIFFRES);
    });

    it(`Carrières (${lang}) : ni chiffre ni offre inventée, la candidature spontanée reste`, async () => {
      const t = await texte(CareersPage, lang);
      expect(t).toMatch(/Aucune offre ouverte|No open positions/);
      expect(t).not.toMatch(CHIFFRES);
      expect(t).not.toMatch(/Frontend Senior|Account Executive|mis à jour cette semaine|updated this week/i);
    });
  }
});
