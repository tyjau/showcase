import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// K-247 : un tag ne déploie rien sans la CI verte sur son commit.
const lire = (f: string) => readFileSync(".github/workflows/" + f, "utf8").split(String.fromCharCode(13)).join("");

describe("déploiement : tests obligatoires", () => {
  it("le build attend la CI, appelée telle quelle", () => {
    expect(lire("deploy.yml")).toContain("uses: ./.github/workflows/ci.yml");
    expect(lire("deploy.yml")).toContain("needs: [setup, tests]");
    expect(lire("ci.yml")).toContain("workflow_call:");
  });
});
