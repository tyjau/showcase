"use client";

import { useEffect, useState } from "react";
import { Play, X } from "lucide-react";
import type { VideoPubliee } from "@/lib/videos";

type Dict = {
  watch: string;
  empty: string;
  close: string;
  subtitles: string;
};

// Deterministic thumbnail gradient per card when a video has no poster (no Math.random — keeps SSR/CSR stable).
const GRADIENTS = [
  "from-[#0F9ED5] to-[#156082]",
  "from-[#156082] to-[#0E2841]",
  "from-[#3CAEF2] to-[#0F9ED5]",
  "from-[#0E2841] to-[#156082]",
];

const duree = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Les vidéos du catalogue unique (spec F-0047) : générées depuis le rejeu des recettes, lues AU BUILD (`lib/videos.ts`). Le lecteur
 * ne naît qu'au clic (rien n'est chargé avant), avec la piste de sous-titres de la langue de la page. Sans vidéo publiable :
 * l'encadré « à venir », jamais un lecteur vide ni une vidéo de démonstration d'un tiers.
 */
export function VideoLibrary({ lang, dict, videos }: { lang: string; dict: Dict; videos: VideoPubliee[] }) {
  const [open, setOpen] = useState<VideoPubliee | null>(null);
  // La ZONE LISIBLE sous la vidéo (PO, 24/11) : chapitre et phrase de l'étape en cours, dans la langue de la page, lus dans les
  // pistes en mode « hidden » (le texte s'affiche sous l'image, pas dans l'image).
  const [zone, setZone] = useState<{ chapitre: string; phrase: string }>({ chapitre: "", phrase: "" });
  const brancherLesPistes = (v: HTMLVideoElement) => {
    for (const t of Array.from(v.textTracks)) {
      t.mode = "hidden";
      t.oncuechange = () => {
        const c = t.activeCues && (t.activeCues[0] as VTTCue | undefined);
        if (!c) return;
        setZone((z) => (t.kind === "chapters" ? { ...z, chapitre: c.text } : { ...z, phrase: c.text }));
      };
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!videos.length) {
    return (
      <section className="mx-auto max-w-6xl px-5 py-12">
        <p role="note" data-videos-a-venir className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center text-muted">
          {dict.empty}
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v, i) => (
          <button
            key={v.id}
            type="button"
            data-video={v.id}
            onClick={() => { setZone({ chapitre: "", phrase: v.description }); setOpen(v); }}
            className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:-translate-y-1 hover:shadow-sm"
          >
            <div
              className={`relative aspect-video bg-gradient-to-br bg-cover bg-center ${GRADIENTS[i % GRADIENTS.length]}`}
              style={v.affiche ? { backgroundImage: `url("${v.affiche}")` } : undefined}
            >
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-[#156082] shadow-lg transition group-hover:scale-105">
                  <Play size={24} fill="currentColor" />
                </span>
              </span>
              {v.dureeS > 0 && (
                <span className="absolute bottom-3 right-3 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">{duree(v.dureeS)}</span>
              )}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="flex-1 font-extrabold leading-snug text-heading">{v.titre}</h3>
              {v.description && <p className="mt-2 text-[13px] text-muted">{v.description}</p>}
              <span className="mt-3 text-[13px] font-bold text-sky-text">{dict.watch}</span>
            </div>
          </button>
        ))}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={open.titre}
          onClick={() => setOpen(null)}
        >
          <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-4">
              <h3 className="mt-0.5 text-lg font-extrabold text-white">{open.titre}</h3>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label={dict.close}
                className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              >
                <X size={18} />
              </button>
            </div>
            <video
              key={open.id}
              src={open.src}
              poster={open.affiche ?? undefined}
              controls
              autoPlay
              playsInline
              preload="metadata"
              crossOrigin="anonymous"
              onLoadedMetadata={(e) => brancherLesPistes(e.currentTarget)}
              className="w-full rounded-t-xl border border-white/10 bg-black shadow-2xl"
            >
              {open.piste && <track kind="subtitles" src={open.piste} srcLang={lang} label={dict.subtitles} default />}
              {open.chapitres && <track kind="chapters" src={open.chapitres} srcLang={lang} />}
            </video>
            <div data-video-zone aria-live="polite" className="min-h-[76px] rounded-b-xl border border-t-0 border-white/10 bg-white/95 px-5 py-3 text-[#0E2841]">
              {zone.chapitre && <p className="text-[11px] font-bold uppercase tracking-wide text-[#156082]">{zone.chapitre}</p>}
              <p className="text-[16px] leading-snug">{zone.phrase}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
