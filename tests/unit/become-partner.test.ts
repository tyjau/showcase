// @vitest-environment jsdom
//
// K-1386 : `request_partner` refuse toute demande sans jeton captcha (403). Le formulaire
// « devenir partenaire » doit donc afficher le widget, envoyer son jeton, et en redemander
// un après un refus (un jeton Turnstile ne sert qu'une fois).
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, createElement, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";

const apiRequestPartner = vi.hoisted(() => vi.fn());
let montages = 0;

vi.mock("@/lib/api", () => ({ apiRequestPartner, getToken: () => null }));
vi.mock("@/lib/analytics", () => ({ trackEvent: () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {} }) }));
vi.mock("next/link", () => ({ default: () => null }));
vi.mock("@/components/turnstile-widget", () => ({
  TurnstileWidget: ({ onToken }: { onToken: (t: string) => void }) => {
    useEffect(() => {
      montages += 1;
      onToken(`jeton-${montages}`);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
  },
}));

import { BecomePartner } from "@/components/become-partner";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dict = { cta: "Envoyer", errCaptcha: "CAPTCHA", errGeneric: "GENERIQUE", doneTitle: "RECU" };
let root: Root;
let hote: HTMLDivElement;

async function remplirEtEnvoyer() {
  const saisir = async (champ: HTMLInputElement, valeur: string) => {
    const pose = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      pose.call(champ, valeur);
      champ.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const champs = hote.querySelectorAll("input");
  await saisir(champs[0], "Acme");
  await saisir(champs[1], "a@acme.test");
  await saisir(champs[2], "acme");
  await cliquer();
}

async function cliquer() {
  const bouton = [...hote.querySelectorAll("button")].find((b) => b.textContent?.includes("Envoyer"))!;
  await act(async () => {
    bouton.click();
  });
}

async function monter() {
  montages = 0;
  hote = document.body.appendChild(document.createElement("div"));
  root = createRoot(hote);
  await act(async () => root.render(createElement(BecomePartner, { lang: "fr", dict })));
}

afterEach(async () => {
  await act(async () => root.unmount());
  hote.remove();
  apiRequestPartner.mockReset();
});

describe("devenir partenaire : captcha", () => {
  it("envoie le jeton du widget avec la demande", async () => {
    apiRequestPartner.mockResolvedValue({ ok: true });
    await monter();
    await remplirEtEnvoyer();
    expect(apiRequestPartner).toHaveBeenCalledWith(expect.objectContaining({ turnstile_token: "jeton-1" }));
  });

  it("annonce le refus du captcha et redemande un jeton neuf", async () => {
    apiRequestPartner.mockResolvedValueOnce({ ok: false, error: "Captcha verification failed" });
    apiRequestPartner.mockResolvedValue({ ok: true });
    await monter();
    await remplirEtEnvoyer();
    expect(hote.textContent).toContain("CAPTCHA");
    await cliquer();
    expect(apiRequestPartner).toHaveBeenLastCalledWith(expect.objectContaining({ turnstile_token: "jeton-2" }));
  });
});
