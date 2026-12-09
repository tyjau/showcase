// Google Analytics 4 — intégration démo pour le showcase (static export).
//
// Piloté par NEXT_PUBLIC_GA_ID (bakée depuis le snapshot au build, cf. forge-config.mjs) : vide →
// no-op complet (dev / démo sans clé). Consent Mode v2 : le consentement analytics démarre `denied`
// (RGPD — cible FR + Afrique francophone) ; le bandeau cookies (components/cookie-consent) le passe à
// `granted` à l'acceptation. K-579 (PO, 08/12) : AUCUN script Google n'est chargé avant l'accord — un
// simple chargement transmet déjà l'adresse IP du visiteur.
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "";
export const GA_ENABLED = !!GA_ID;

// Clé localStorage du choix de consentement (persisté pour ne pas re-demander à chaque visite).
export const CONSENT_KEY = "skyrh.consent.analytics";

type GtagArgs = [string, ...unknown[]];
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: GtagArgs) => void;
  }
}

/** Envoie un événement GA4. No-op si GA est désactivé (pas d'ID) ou si gtag n'est pas chargé. */
export function trackEvent(name: string, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}

/** Met à jour le consentement analytics (appelé par le bandeau cookies) + le persiste. */
export function setAnalyticsConsent(granted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CONSENT_KEY, granted ? "granted" : "denied");
  } catch {
    /* storage indisponible */
  }
  if (granted) chargerGa();
  if (typeof window.gtag === "function") {
    window.gtag("consent", "update", { analytics_storage: granted ? "granted" : "denied" });
  }
}

/** Pose gtag.js une seule fois. À n'appeler qu'après l'accord. No-op sans identifiant de mesure. */
export function chargerGa(id: string = GA_ID): void {
  if (!id || typeof window === "undefined" || document.getElementById("ga-js")) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js ne reconnait une commande que si l element pousse est l objet Arguments : un tableau (parametres rest) serait
    // ignore et aucune mesure ne partirait. C est la forme du fragment officiel de Google.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
  window.gtag("js", new Date());
  window.gtag("config", id, { anonymize_ip: true });
  const script = document.createElement("script");
  script.id = "ga-js";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Le choix de consentement déjà enregistré ("granted" | "denied"), ou null si jamais répondu. */
export function storedConsent(): "granted" | "denied" | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}
