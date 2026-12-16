// @vitest-environment jsdom
//
// K-2643 : l'onglet Factures du compte affichait le statut brut du serveur (« issued »). La pastille
// doit dire le statut dans la langue de la page, pour les quatre statuts d'une facture du hub
// (BillingHistoryController::INVOICE_STATUSES : draft, issued, paid, void).
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import fr from "@/dictionaries/fr.json";
import en from "@/dictionaries/en.json";

const factures = vi.hoisted(() =>
  ["draft", "issued", "paid", "void"].map((status, i) => ({
    id: i + 1, period: "2026-12", total: 10, paid: 0, outstanding: 10, currency: "EUR", status,
  })),
);

vi.mock("@/lib/api", () => ({ apiAuthed: async () => ({ ok: true, data: { invoices: factures } }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/fr/account", useRouter: () => ({}) }));

import { InvoicesTab } from "@/components/account-portal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let hote: HTMLDivElement;

async function statutsAffiches(dict: Record<string, string>) {
  hote = document.createElement("div");
  document.body.appendChild(hote);
  root = createRoot(hote);
  await act(async () => {
    root.render(createElement(InvoicesTab, { dict }));
  });
  return [...hote.querySelectorAll("tbody tr")].map((tr) => tr.querySelector("span.rounded-full")?.textContent);
}

afterEach(() => {
  act(() => root.unmount());
  hote.remove();
});

describe("K-2643 : le statut d'une facture est traduit", () => {
  it("en français", async () => {
    expect(await statutsAffiches(fr.accountPage as unknown as Record<string, string>)).toEqual(["Brouillon", "Émise", "Payée", "Annulée"]);
  });

  it("en anglais", async () => {
    expect(await statutsAffiches(en.accountPage as unknown as Record<string, string>)).toEqual(["Draft", "Issued", "Paid", "Voided"]);
  });
});
