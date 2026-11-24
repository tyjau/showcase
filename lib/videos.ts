/**
 * Le catalogue des vidéos (spec F-0047 de skyrh-docs), LU AU BUILD comme le catalogue des modules : le site est une exportation
 * statique, et son `connect-src` n'a pas à s'ouvrir à l'hôte des médias. Une vidéo qui change d'état (retirée, en retard,
 * périmée) demande donc un nouveau build ; un retrait d'urgence = nouveau build ET suppression du fichier chez l'hôte.
 *
 * Source : `SHOWCASE_VIDEOS_BASE` (adresse https du dossier des médias). Absente, injoignable ou illisible : aucune vidéo, la page
 * rend son encadré « à venir » — jamais un échec du build.
 */
export type Langue = "fr" | "en";
export type Textes = Partial<Record<string, string>>;

export type EntreeDeCatalogue = {
  titre?: Textes;
  description?: Textes;
  modules?: string[];
  duree_s?: number;
  filmee_le?: string;
  fichier?: string;
  /** Une vidéo PAR LANGUE (PO, 24/11 : l'interface filmée suit la langue) ; `fichier` reste le repli (français). */
  fichiers?: Textes;
  affiche?: string | null;
  affiches?: Textes;
  pistes?: Textes;
  chapitres?: Textes;
  retiree?: boolean;
  en_retard?: { depuis: string; motif?: string } | null;
};

export type VideoPubliee = {
  id: string;
  titre: string;
  description: string;
  modules: string[];
  dureeS: number;
  src: string;
  affiche: string | null;
  piste: string | null;
  chapitres: string | null;
  filmeeLe: string;
};

/** L'hôte des médias (décision du PO du 2026-11-24) : le dossier PUBLIC du site de documentation. La variable prime. */
export const BASE_PAR_DEFAUT = "https://rh.ikwhat.com/skyrh/docs-staging/medias/";

const JOUR_MS = 86_400_000;

/** Une adresse sous la base, jamais un chemin qui en sort ni une autre origine. */
export function adresse(base: string, fichier: string | null | undefined): string | null {
  if (!base || !fichier || /^[a-z]+:|^\/|\.\./i.test(fichier)) return null;
  return `${base.replace(/\/+$/, "")}/${fichier}`;
}

/**
 * Les vidéos que la vitrine peut montrer, dans la langue de la page. Règle de fraîcheur côté vitrine (pas de version
 * d'application à comparer) : retirée, sans fichier, filmée il y a plus de 90 jours, ou en retard (recette rouge) depuis plus de
 * 7 jours → écartée. Un prospect ne voit jamais une vidéo qu'on sait fausse.
 */
export function videosPubliables(catalogue: unknown, base: string, langue: Langue, aujourdhui: Date): VideoPubliee[] {
  const c = catalogue as { format?: number; videos?: Record<string, EntreeDeCatalogue> } | null;
  if (!c || c.format !== 1 || !c.videos || typeof c.videos !== "object") return [];
  const age = (d: string | undefined) => (aujourdhui.getTime() - Date.parse(String(d || ""))) / JOUR_MS;
  const texte = (t: Textes | undefined) => (t && (t[langue] || t.fr)) || "";
  return Object.entries(c.videos)
    .filter(([id, e]) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && e && !e.retiree)
    .filter(([, e]) => age(e.filmee_le) <= 90 && (!e.en_retard || age(e.en_retard.depuis) <= 7))
    .map(([id, e]) => ({
      id,
      titre: texte(e.titre),
      description: texte(e.description),
      modules: Array.isArray(e.modules) ? e.modules : [],
      dureeS: Math.round(Number(e.duree_s) || 0),
      src: adresse(base, e.fichiers?.[langue] || e.fichiers?.fr || e.fichier) ?? "",
      affiche: adresse(base, e.affiches?.[langue] || e.affiches?.fr || e.affiche),
      piste: adresse(base, e.pistes?.[langue] || e.pistes?.fr),
      chapitres: adresse(base, e.chapitres?.[langue] || e.chapitres?.fr),
      filmeeLe: String(e.filmee_le),
    }))
    .filter((v) => v.src && v.titre)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Lu UNE fois par build (exportation statique) ; 5 s au plus ; tout échec = aucune vidéo. */
export async function lireVideos(langue: Langue): Promise<VideoPubliee[]> {
  const base = (process.env.SHOWCASE_VIDEOS_BASE ?? BASE_PAR_DEFAUT).trim();
  if (!/^https:\/\//.test(base)) return [];
  try {
    const res = await fetch(adresse(base, "catalogue.json")!, { signal: AbortSignal.timeout(5000), cache: "force-cache" });
    if (!res.ok) return [];
    return videosPubliables(await res.json(), base, langue, new Date());
  } catch {
    return [];
  }
}
