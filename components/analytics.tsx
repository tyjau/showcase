"use client";

import { useEffect } from "react";
import { chargerGa, storedConsent } from "@/lib/analytics";

/**
 * Google Analytics 4. Un visiteur qui a déjà accepté retrouve la mesure au chargement ; les autres ne
 * reçoivent aucun script Google (lib/analytics.chargerGa est aussi appelé au clic « Accepter »).
 */
export function Analytics() {
  useEffect(() => {
    if (storedConsent() === "granted") chargerGa();
  }, []);
  return null;
}
