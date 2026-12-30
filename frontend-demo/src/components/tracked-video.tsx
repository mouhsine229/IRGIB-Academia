"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CirclePlay, Gauge } from "lucide-react";
import type { VideoChapter } from "@/lib/types";

type Range = [number, number];
type StoredWatch = { duration: number; ranges: Range[] };

function readWatch(key: string): StoredWatch {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { duration: 0, ranges: [] };
    const value = JSON.parse(raw) as StoredWatch;
    if (!Array.isArray(value.ranges)) return { duration: 0, ranges: [] };
    return { duration: Number(value.duration) || 0, ranges: value.ranges.filter(range => Array.isArray(range) && range.length === 2 && Number.isFinite(range[0]) && Number.isFinite(range[1])) };
  } catch { return { duration: 0, ranges: [] }; }
}

function mergeRange(ranges: Range[], start: number, end: number): Range[] {
  const next = [...ranges, [Math.max(0, start), Math.max(start, end)] as Range].sort((a, b) => a[0] - b[0]);
  const merged: Range[] = [];
  for (const range of next) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1] + 0.12) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  return merged;
}

export function TrackedVideo({ src, type, title, watchKey, chapters = [], transcript, onVerifiedChange }: {
  src: string; type: string; title: string; watchKey: string; chapters?: VideoChapter[]; transcript?: string; onVerifiedChange?: (verified: boolean) => void;
}) {
  const storageKey = `irgib-video-watch:${watchKey}`;
  const videoRef = useRef<HTMLVideoElement>(null);
  const previousRef = useRef<{ time: number; wall: number } | null>(null);
  const [duration, setDuration] = useState(0);
  const [ranges, setRanges] = useState<Range[]>([]);
  const [ready, setReady] = useState(false);
  const [metadataReady, setMetadataReady] = useState(false);
  const watched = useMemo(() => ranges.reduce((sum, [start, end]) => sum + Math.max(0, end - start), 0), [ranges]);
  const fraction = duration ? Math.min(1, watched / duration) : 0;
  const verified = ready && metadataReady && duration > 0 && fraction >= 0.9;
  const frontier = ranges.at(-1)?.[1] ?? 0;

  useEffect(() => {
    const saved = readWatch(storageKey);
    const frame = window.requestAnimationFrame(() => {
      setRanges(saved.ranges);
      setDuration(saved.duration);
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [storageKey]);

  useEffect(() => { onVerifiedChange?.(verified); }, [verified, onVerifiedChange]);

  const save = useCallback((nextRanges: Range[], nextDuration: number) => {
    setRanges(nextRanges);
    try { localStorage.setItem(storageKey, JSON.stringify({ duration: nextDuration, ranges: nextRanges } satisfies StoredWatch)); } catch { /* playback still works if storage is unavailable */ }
  }, [storageKey]);

  function handleMetadata(video: HTMLVideoElement) {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    const nextDuration = video.duration;
    setDuration(nextDuration);
    setMetadataReady(true);
    const saved = readWatch(storageKey);
    const valid = saved.duration > 0 && Math.abs(saved.duration - nextDuration) < 1 && saved.ranges.length > 0;
    if (!valid && saved.ranges.length) save([], nextDuration);
    else if (saved.duration !== nextDuration) save(saved.ranges, nextDuration);
    if (!valid && video.currentTime > 0) video.currentTime = 0;
    previousRef.current = { time: video.currentTime, wall: performance.now() };
  }

  function handleTimeUpdate(video: HTMLVideoElement) {
    const now = performance.now();
    const previous = previousRef.current;
    previousRef.current = { time: video.currentTime, wall: now };
    if (!previous || document.visibilityState !== "visible" || video.paused || video.playbackRate !== 1) return;
    const mediaDelta = video.currentTime - previous.time;
    const wallDelta = (now - previous.wall) / 1000;
    if (mediaDelta <= 0 || wallDelta <= 0 || mediaDelta > wallDelta + 0.65) return;
    save(mergeRange(ranges, previous.time, video.currentTime), video.duration);
  }

  function handleSeeking(video: HTMLVideoElement) {
    if (video.currentTime > frontier + 0.75) video.currentTime = frontier;
    previousRef.current = { time: video.currentTime, wall: performance.now() };
  }

  function handleRateChange(video: HTMLVideoElement) {
    if (video.playbackRate !== 1) video.playbackRate = 1;
  }

  useEffect(() => {
    const resetBaseline = () => {
      const video = videoRef.current;
      if (video) previousRef.current = { time: video.currentTime, wall: performance.now() };
    };
    document.addEventListener("visibilitychange", resetBaseline);
    return () => document.removeEventListener("visibilitychange", resetBaseline);
  }, []);

  const timeLabel = (seconds: number) => `${Math.floor(seconds / 60)} min ${String(Math.floor(seconds % 60)).padStart(2, "0")} s`;
  return <div className="tracked-video">
    <video ref={videoRef} className="course-video" controls controlsList="nodownload noplaybackrate" disablePictureInPicture playsInline preload="metadata" aria-label={title}
      onLoadedMetadata={event => handleMetadata(event.currentTarget)}
      onPlay={event => { const video = event.currentTarget; previousRef.current = { time: video.currentTime, wall: performance.now() }; }}
      onPause={() => { previousRef.current = null; }}
      onSeeking={event => handleSeeking(event.currentTarget)}
      onTimeUpdate={event => handleTimeUpdate(event.currentTarget)}
      onRateChange={event => handleRateChange(event.currentTarget)}>
      <source src={src} type={type} />Votre navigateur ne peut pas lire cette vidéo. Téléchargez le fichier pour la consulter.
    </video>
    <div className="video-watch-status" aria-live="polite">
      <div className="video-watch-heading"><span>{verified ? <Check size={16} /> : <CirclePlay size={16} />} {verified ? "Vidéo validée" : "Lecture requise à vitesse normale"}</span><span><Gauge size={15} /> 1×</span></div>
      <div className="video-watch-track" role="progressbar" aria-label="Progression de la vidéo regardée" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(fraction * 100)}><span style={{ width: `${Math.floor(fraction * 100)}%` }} /></div>
      <small>{ready && duration ? `${timeLabel(Math.min(watched, duration))} regardées · 90 % requis` : "Chargement de la durée de la vidéo…"}</small>
    </div>
    {chapters.length > 0 && <nav className="video-chapters" aria-label="Chapitres vidéo"><strong>Chapitres</strong>{chapters.map((chapter, index) => <button type="button" key={`${chapter.start}-${chapter.title}`} disabled={chapter.start > frontier + 0.75} onClick={() => { const video = videoRef.current; if (video && chapter.start <= frontier + 0.75) { video.currentTime = chapter.start; void video.play(); } }}><span>{String(Math.floor(chapter.start / 60)).padStart(2, "0")}:{String(Math.floor(chapter.start % 60)).padStart(2, "0")}</span>{chapter.title}{chapter.start > frontier + 0.75 && <small>À regarder d’abord</small>}</button>)}</nav>}
    {transcript && <details className="video-transcript"><summary>Afficher la transcription</summary><p className="preserve-lines">{transcript}</p></details>}
  </div>;
}
