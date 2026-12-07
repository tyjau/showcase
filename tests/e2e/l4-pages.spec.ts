import { test, expect } from "@playwright/test";
import fr from "../../dictionaries/fr.json";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skyrh.theme", "dark"));
  await page.setViewportSize({ width: 1440, height: 1000 });
});

test("careers — team filter narrows the job list", async ({ page }) => {
  const jobs = fr.careersPage.jobs;
  const team = jobs[0].team;
  await page.goto("/fr/careers");
  const apply = page.locator('a[href*="sujet=candidature"]');
  await expect(apply).toHaveCount(jobs.length);
  await page.getByRole("button", { name: team, exact: true }).click();
  await expect(apply).toHaveCount(jobs.filter((j) => j.team === team).length);
  await page.getByRole("button", { name: fr.careersPage.allTeams, exact: true }).click();
  await expect(apply).toHaveCount(jobs.length);
  await page.screenshot({ path: "tests/visual/__captures__/l4/careers.png", fullPage: true });
});

test("status — every service of the dictionary is listed", async ({ page }) => {
  await page.goto("/fr/status");
  for (const service of fr.statusPage.services) {
    await expect(page.getByText(service.name, { exact: true })).toBeVisible();
  }
  await page.screenshot({ path: "tests/visual/__captures__/l4/status.png", fullPage: true });
});

test("partners — 'Devenir partenaire' routes to the application form", async ({ page }) => {
  await page.goto("/fr/partners");
  await expect(page.locator('a[href*="/become-partner"]')).toHaveCount(1);
});
