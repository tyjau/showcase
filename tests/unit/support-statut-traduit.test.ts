// @vitest-environment jsdom
//
// K-3086 : la liste et le fil des demandes de support du compte affichaient le statut brut du serveur.
// Les quatre statuts d'un ticket du hub (SupportController::STATUSES) se disent dans la langue de la page.
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import fr from "@/dictionaries/fr.json";
import en from "@/dictionaries/en.json";

const tickets = vi.hoisted(() =>
  ["open", "pending", "resolved", "closed"].map((status, i) => ({
    id: i + 1, subject: `Sujet ${i + 1}`, status, updated_at: "2026-12-16", message_count: 1,
  })),
);

vi.mock("@/lib/api", () => ({
  apiAuthed: async (action: string) =>
    action === "my_support_tickets"
      ? { ok: true, data: { tickets } }
      : { ok: true, data: { ...tickets[1], messages: [] } },
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/fr/account" }));
vi.mock("next/link", () => ({ default: () => null }));

import { SupportSection } from "@/components/support-section";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let hote: HTMLDivElement;

async function monter(dict: unknown) {
  hote = document.createElement("div");
  document.body.appendChild(hote);
  root = createRoot(hote);
  await act(async () => {
    root.render(createElement(SupportSection, { dict: dict as Record<string, string> }));
  });
}

const pastilles = () => [...hote.querySelectorAll("span.rounded-full")].map((s) => s.textContent);
const ouvrir = async (sujet: string) => {
  const ligne = [...hote.querySelectorAll("button")].find((b) => b.textContent?.includes(sujet))!;
  await act(async () => {
    ligne.click();
  });
};

afterEach(() => {
  act(() => root.unmount());
  hote.remove();
});

describe("K-3086 : le statut d'un ticket de support est traduit", () => {
  it("dans la liste et dans le fil, en français", async () => {
    await monter(fr.accountPage);
    expect(pastilles()).toEqual(["Ouvert", "En attente", "Résolu", "Fermé"]);
    await ouvrir("Sujet 2");
    expect(pastilles()).toEqual(["En attente"]);
  });

  it("dans la liste, en anglais", async () => {
    await monter(en.accountPage);
    expect(pastilles()).toEqual(["Open", "Pending", "Resolved", "Closed"]);
  });
});
