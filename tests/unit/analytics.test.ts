// @vitest-environment jsdom
//
// lib/analytics.ts drives GA4: event tracking + Consent Mode v2 consent updates. Both must be
// resilient no-ops when gtag isn't loaded (GA disabled or not yet ready), and consent must persist.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { trackEvent, setAnalyticsConsent, storedConsent, chargerGa, CONSENT_KEY } from "@/lib/analytics";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { Analytics } from "@/components/analytics";
import { GEO_COUNTRIES } from "@/lib/geo";

beforeEach(() => {
  localStorage.clear();
  delete (window as unknown as { gtag?: unknown }).gtag;
});

describe("trackEvent", () => {
  it("forwards the event name + params to gtag", () => {
    const gtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;
    trackEvent("sign_up", { plan: "BUSINESS" });
    expect(gtag).toHaveBeenCalledWith("event", "sign_up", { plan: "BUSINESS" });
  });

  it("is a safe no-op when gtag is absent", () => {
    expect(() => trackEvent("sign_up")).not.toThrow();
  });
});

describe("analytics consent", () => {
  it("persists 'granted' and pushes a consent update to gtag", () => {
    const gtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;
    setAnalyticsConsent(true);
    expect(localStorage.getItem(CONSENT_KEY)).toBe("granted");
    expect(gtag).toHaveBeenCalledWith("consent", "update", { analytics_storage: "granted" });
    expect(storedConsent()).toBe("granted");
  });

  it("persists 'denied' and reads it back", () => {
    setAnalyticsConsent(false);
    expect(storedConsent()).toBe("denied");
  });

  it("returns null when no choice has been made yet", () => {
    expect(storedConsent()).toBeNull();
  });
});

const render = (e: ReturnType<typeof createElement>) => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  act(() => createRoot(document.createElement("div")).render(e));
};

describe("aucun script Google avant l accord (K-579)", () => {
  const scripts = () => document.querySelectorAll('script[src*="googletagmanager"]').length;
  beforeEach(() => document.getElementById("ga-js")?.remove());

  it("ne pose rien au montage sans accord, ni après un refus", () => {
    render(createElement(Analytics));
    setAnalyticsConsent(false);
    render(createElement(Analytics));
    expect(scripts()).toBe(0);
  });

  it("pose le script une seule fois à l accord", () => {
    chargerGa("G-TEST");
    chargerGa("G-TEST");
    expect(scripts()).toBe(1);
  });
});

describe("pays annoncés (K-307)", () => {
  it("n annonce aucun pays dont le référentiel n est pas signé", () => {
    const nonSignes = ["AR", "BR", "CA", "CD", "CL", "CO", "GH", "KE", "MA", "MX", "NG", "PE", "SA", "TD", "US", "UY"];
    expect(GEO_COUNTRIES.filter((c) => nonSignes.includes(c.code))).toEqual([]);
    expect(GEO_COUNTRIES).toHaveLength(24);
  });
});
