import { test, expect } from "@playwright/test";
import fr from "../../dictionaries/fr.json";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skyrh.theme", "dark"));
  await page.setViewportSize({ width: 1440, height: 1000 });
});

test("careers — no opening published, spontaneous application stays", async ({ page }) => {
  const c = fr.careersPage;
  expect(c.jobs).toHaveLength(0);
  await page.goto("/fr/careers");
  await expect(page.getByText(c.noJobs)).toBeVisible();
  await expect(page.getByRole("link", { name: c.apply })).toHaveCount(0);
  await expect(page.getByRole("link", { name: c.perksCta })).toHaveAttribute("href", /contact/??sujet=candidature/);
  await page.screenshot({ path: "tests/visual/__captures__/l4/careers.png", fullPage: true });
});

test("partners — 'Devenir partenaire' routes to the application form", async ({ page }) => {
  await page.goto("/fr/partners");
  await expect(page.locator('a[href*="/become-partner"]')).toHaveCount(1);
});
