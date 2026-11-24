import { describe, expect, it } from "vitest";
import { BASE_PAR_DEFAUT, adresse, videosPubliables } from "@/lib/videos";

// Le catalogue unique des vidéos (spec F-0047), lu au build : chaque règle épinglée dans les deux sens.
const BASE = "https://medias.exemple/skyrh/medias/";
const JOUR = new Date("2026-11-24T12:00:00Z");
const entree = (o: Record<string, unknown> = {}) => ({
  titre: { fr: "Déclarer une note de frais", en: "Submitting an expense claim" },
  description: { fr: "Depuis votre portail.", en: "From your portal." },
  modules: ["WAGE"], duree_s: 74.4, filmee_le: "2026-11-20", fichier: "notes-de-frais.abcd1234.webm",
  affiche: "notes-de-frais.entete.png", pistes: { fr: "notes-de-frais.fr.vtt", en: "notes-de-frais.en.vtt" }, chapitres: { fr: "notes-de-frais.chapitres.fr.vtt" },
  retiree: false, en_retard: null, ...o,
});
const cat = (videos: Record<string, unknown>) => ({ format: 1, videos });

describe("videosPubliables", () => {
  it("rend la vidéo dans la langue de la page, adresses sous la base", () => {
    const [v] = videosPubliables(cat({ "notes-de-frais": entree() }), BASE, "en", JOUR);
    expect(v).toMatchObject({ id: "notes-de-frais", titre: "Submitting an expense claim", dureeS: 74,
      src: "https://medias.exemple/skyrh/medias/notes-de-frais.abcd1234.webm", piste: "https://medias.exemple/skyrh/medias/notes-de-frais.en.vtt" });
  });
  it("repli sur le français quand la langue manque", () => {
    const [v] = videosPubliables(cat({ "notes-de-frais": entree({ titre: { fr: "Titre" }, pistes: { fr: "x.fr.vtt" } }) }), BASE, "en", JOUR);
    expect(v.titre).toBe("Titre");
    expect(v.piste).toMatch(/x\.fr\.vtt$/);
  });
  it("écarte une vidéo retirée, sans fichier, filmée il y a plus de 90 jours", () => {
    expect(videosPubliables(cat({ a: entree({ retiree: true }) }), BASE, "fr", JOUR)).toEqual([]);
    expect(videosPubliables(cat({ a: entree({ fichier: undefined }) }), BASE, "fr", JOUR)).toEqual([]);
    expect(videosPubliables(cat({ a: entree({ filmee_le: "2026-08-20" }) }), BASE, "fr", JOUR)).toEqual([]);
    expect(videosPubliables(cat({ a: entree({ filmee_le: "2026-08-27" }) }), BASE, "fr", JOUR)).toHaveLength(1);
  });
  it("en retard : gardée jusqu’à 7 jours, écartée au-delà", () => {
    expect(videosPubliables(cat({ a: entree({ en_retard: { depuis: "2026-11-20" } }) }), BASE, "fr", JOUR)).toHaveLength(1);
    expect(videosPubliables(cat({ a: entree({ en_retard: { depuis: "2026-11-10" } }) }), BASE, "fr", JOUR)).toEqual([]);
  });
  it("un catalogue illisible, d’un autre format ou un identifiant hors kebab-case ne rend rien", () => {
    expect(videosPubliables(null, BASE, "fr", JOUR)).toEqual([]);
    expect(videosPubliables({ format: 2, videos: { a: entree() } }, BASE, "fr", JOUR)).toEqual([]);
    expect(videosPubliables(cat({ "Mauvais_Id": entree() }), BASE, "fr", JOUR)).toEqual([]);
  });
});

describe("une vidéo par langue", () => {
  it("la vidéo et l'affiche de la langue de la page, sinon le français, sinon le fichier de repli", () => {
    const e = entree({ fichiers: { fr: "v.fr.webm", en: "v.en.webm" }, affiches: { fr: "a.fr.png" } });
    const [en] = videosPubliables(cat({ "notes-de-frais": e }), BASE, "en", JOUR);
    expect(en.src).toBe("https://medias.exemple/skyrh/medias/v.en.webm");
    expect(en.affiche).toBe("https://medias.exemple/skyrh/medias/a.fr.png");
    const [fr] = videosPubliables(cat({ "notes-de-frais": entree() }), BASE, "fr", JOUR);
    expect(fr.src).toBe("https://medias.exemple/skyrh/medias/notes-de-frais.abcd1234.webm");
  });
});

describe("hôte des médias", () => {
  it("par défaut : le dossier PUBLIC du site de doc (décision du PO du 24/11), en https", () => {
    expect(BASE_PAR_DEFAUT).toMatch(/^https:\/\/.+\/medias\/$/);
  });
  it("les chapitres de la langue, sinon du français (zone lisible)", () => {
    const [v] = videosPubliables(cat({ "notes-de-frais": entree() }), BASE, "en", JOUR);
    expect(v.chapitres).toBe("https://medias.exemple/skyrh/medias/notes-de-frais.chapitres.fr.vtt");
  });
});

describe("adresse", () => {
  it("reste sous la base", () => {
    expect(adresse(BASE, "v.webm")).toBe("https://medias.exemple/skyrh/medias/v.webm");
    expect(adresse(BASE, "../v.webm")).toBeNull();
    expect(adresse(BASE, "https://ailleurs/v.webm")).toBeNull();
    expect(adresse(BASE, "/v.webm")).toBeNull();
    expect(adresse("", "v.webm")).toBeNull();
  });
});
