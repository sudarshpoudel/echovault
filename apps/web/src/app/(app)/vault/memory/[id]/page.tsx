/**
 * Memory Detail Page — the heart of EchoVault.
 * Audio playback, written stories, narration, inline title edit,
 * edit-details modal, delete confirm, photos.
 */
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Play, Pause, Globe, Calendar, ChevronLeft, Mic,
  Lock, AlertCircle, Loader2, FileText, Volume2, VolumeX,
  PenLine, Check, X, BookOpen, Trash2, Settings2, MapPin,
  ImagePlus, Unlock, Share2, Copy, CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import { apiGet, apiPatch, apiDelete, apiPost, apiUpload } from '@/lib/devSession';


const LANGUAGES = [
  { code: 'ne-NP', flag: '🇳🇵', name: 'Nepali' },
  { code: 'en-US', flag: '🇺🇸', name: 'English' },
  { code: 'hi-IN', flag: '🇮🇳', name: 'Hindi' },
  { code: 'es-ES', flag: '🇪🇸', name: 'Spanish' },
  { code: 'ja-JP', flag: '🇯🇵', name: 'Japanese' },
  { code: 'fr-FR', flag: '🇫🇷', name: 'French' },
  { code: 'de-DE', flag: '🇩🇪', name: 'German' },
  { code: 'ko-KR', flag: '🇰🇷', name: 'Korean' },
  { code: 'zh-CN', flag: '🇨🇳', name: 'Chinese' },
  { code: 'ar-SA', flag: '🇸🇦', name: 'Arabic' },
  { code: 'pt-BR', flag: '🇧🇷', name: 'Portuguese' },
  { code: 'ru-RU', flag: '🇷🇺', name: 'Russian' },
];

interface MediaItem {
  id: string;
  mediaType: string;
  storageKey: string;
  /** Signed, time-limited URL from the API. Media URLs must not be built client-side. */
  url: string;
  mimeType: string | null;
  durationSeconds: number | null;
  sortOrder: number;
  capturedAt: string | null;
}

interface Narration {
  id: string;
  languageCode: string;
  isVoiceClone: boolean;
  confidenceScore: number | null;
}

interface Memory {
  id: string;
  vaultId: string;
  status: string;
  encryptedTitle: string;
  isTitleAiGenerated: boolean;
  memorizedAt: string;
  city: string | null;
  country: string | null;
  countryCode: string | null;
  isMinorTagged: boolean;
  transcriptAvailable: boolean;
  ageLockType: string | null;
  ageLockDate: string | null;
  createdAt: string;
  mediaItems: MediaItem[];
  narrations: Narration[];
}

function formatTime(secs: number): string {
  if (!isFinite(secs)) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// T11: chapters every CHAPTER_INTERVAL_S seconds when recording is long enough
const CHAPTER_INTERVAL_S = 300; // 5 minutes
const MIN_DURATION_FOR_CHAPTERS = 360; // 6 minutes before showing chapter markers

// T13: available playback speeds
const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
type Speed = typeof SPEEDS[number];

// ── Audio Player (T11 chapters + T13 speed) ──────────────────────
function AudioPlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [speed, setSpeed] = useState<Speed>(1); // T13

  const audioUrl = src;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress(audio.duration ? (audio.currentTime / audio.duration) * 100 : 0);
    };
    const onLoadedMetadata = () => {
      // WebM from MediaRecorder reports Infinity. Seeking past the end forces the
      // browser to scan for the true duration, which then arrives via durationchange.
      if (!Number.isFinite(audio.duration)) {
        const onDurationChange = () => {
          if (Number.isFinite(audio.duration)) {
            setDuration(audio.duration);
            audio.currentTime = 0;
            audio.removeEventListener('durationchange', onDurationChange);
          }
        };
        audio.addEventListener('durationchange', onDurationChange);
        audio.currentTime = Number.MAX_SAFE_INTEGER;
        return;
      }
      setDuration(audio.duration);
    };
    const onEnded = () => { setPlaying(false); setProgress(100); };
    const onError = () => setAudioError('Could not load audio file.');
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, []);

  // T13: sync playback rate when speed state changes
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) { audio.pause(); setPlaying(false); }
    else { audio.play().then(() => setPlaying(true)).catch(() => setAudioError('Playback blocked. Click the page first.')); }
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    audio.currentTime = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * audio.duration;
  }

  function cycleSpeed() {
    const idx = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  }

  // T11: chapter tick positions as percentage values.
  //
  // Number.isFinite is load-bearing. MediaRecorder writes WebM without a duration
  // header, so audio.duration is Infinity until the browser has scanned the file.
  // `Infinity >= MIN_DURATION_FOR_CHAPTERS` is true and `t < Infinity` is always
  // true, so this loop pushed until the array hit its maximum length and threw
  // RangeError — which crashed the entire memory page, including the delete button.
  const chapterMarkers: number[] = [];
  if (Number.isFinite(duration) && duration >= MIN_DURATION_FOR_CHAPTERS) {
    let t = CHAPTER_INTERVAL_S;
    while (t < duration) {
      chapterMarkers.push((t / duration) * 100);
      t += CHAPTER_INTERVAL_S;
    }
  }

  return (
    <div className="p-5 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- a family voice
          recording has no caption track to reference. The accessibility answer for
          this content is the transcript feature, tracked in IMPLEMENTATION_STATUS. */}
      <audio ref={audioRef} src={audioUrl} preload="metadata" muted={muted} crossOrigin="anonymous" />
      <div className="flex items-center gap-2 mb-4">
        <Mic size={13} style={{ color: 'var(--accent-gold)' }} />
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Original Recording</span>
        {Number.isFinite(duration) && duration > 0 && <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>{formatTime(duration)}</span>}
      </div>
      {audioError && (
        <p className="text-xs px-3 py-2 rounded-lg mb-3" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030' }}>{audioError}</p>
      )}

      {/* T11: chapter label above scrubber */}
      {chapterMarkers.length > 0 && (
        <div className="flex items-center gap-1.5 mb-2">
          <BookOpen size={11} style={{ color: 'var(--text-muted)' }} />
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {chapterMarkers.length + 1} chapters ·{' '}
            Chapter {Math.floor(currentTime / CHAPTER_INTERVAL_S) + 1}
          </span>
        </div>
      )}

      {/* Scrubber with T11 chapter markers */}
        <div className="relative h-8 mb-4 cursor-pointer rounded-lg overflow-hidden" style={{ background: 'var(--border)' }} onClick={seek}
          role="slider" tabIndex={0}
          aria-label="Seek within the recording"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}
          onKeyDown={(e) => {
            const audio = audioRef.current;
            if (!audio || !Number.isFinite(audio.duration)) return;
            if (e.key === 'ArrowRight') { e.preventDefault(); audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 5); }
          }}
        >
        <div className="absolute inset-y-0 left-0" style={{ width: `${progress}%`, background: 'rgba(201,168,76,0.25)' }} />
        <div className="absolute inset-0 flex items-center justify-center gap-px px-2">
          {Array.from({ length: 55 }).map((_, i) => (
            <div key={i} style={{ width: 2, height: `${4 + Math.sin(i * 0.7) * 8 + (i % 5) * 1.2}px`, background: (i / 55) * 100 < progress ? 'var(--accent-gold)' : 'var(--border-warm)', borderRadius: 1, flexShrink: 0 }} />
          ))}
        </div>
        {/* T11: chapter tick marks */}
        {chapterMarkers.map((pct) => (
          <div
            key={pct}
            className="absolute top-0 bottom-0 w-px"
            style={{ left: `${pct}%`, background: 'rgba(201,168,76,0.6)', zIndex: 2 }}
            title={`Chapter at ${formatTime((pct / 100) * duration)}`}
          />
        ))}
        {progress > 0 && progress < 100 && (
          <div className="absolute top-0 bottom-0 w-0.5" style={{ left: `${progress}%`, background: 'var(--accent-gold)', transform: 'translateX(-50%)', zIndex: 3 }} />
        )}
      </div>

      <div className="flex items-center gap-3">
        <button onClick={togglePlay} className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-105 flex-shrink-0" style={{ background: 'var(--accent-gold)' }}>
          {playing ? <Pause size={16} fill="#0d0d0d" stroke="none" /> : <Play size={16} fill="#0d0d0d" stroke="none" style={{ marginLeft: 2 }} />}
        </button>
        <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)', minWidth: 36 }}>{formatTime(currentTime)}</span>
        <div className="flex-1" />
        {/* T13: speed control */}
        <button
          onClick={cycleSpeed}
          className="px-2 py-1 rounded-lg text-xs font-mono font-semibold transition-colors"
          style={{ color: speed !== 1 ? 'var(--accent-gold)' : 'var(--text-muted)', background: speed !== 1 ? 'rgba(201,168,76,0.1)' : 'transparent', border: '1px solid var(--border)' }}
          title="Cycle playback speed"
        >
          {speed}×
        </button>
        <button onClick={() => setMuted(!muted)} className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ color: muted ? '#e85030' : 'var(--text-muted)' }}>
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
      </div>
    </div>
  );
}

// ── Story Text ───────────────────────────────────────────────────
function StoryText({ src }: { src: string }) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The signed media URL serves the stored file directly. The old
    // /api/v1/media/text route read any file in dev-media/ by name with no
    // authentication, so it was removed.
    fetch(src)
      .then((r) => (r.ok ? r.text() : null))
      .then((content) => { if (content) setText(content); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [src]);

  if (loading) return (
    <div className="p-5 rounded-2xl border flex items-center gap-3 text-sm" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
      <Loader2 size={14} className="animate-spin" /> Loading story…
    </div>
  );
  if (!text) return (
    <div className="p-5 rounded-2xl border text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
      <FileText size={24} style={{ color: 'var(--border-warm)', margin: '0 auto 8px' }} />
      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Story content unavailable.</p>
    </div>
  );
  return (
    <div className="p-6 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-2 mb-4">
        <BookOpen size={14} style={{ color: 'var(--accent-gold)' }} />
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Written Story</span>
        <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>{text.trim().split(/\s+/).length} words</span>
      </div>
      <div className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif', lineHeight: 1.9 }}>
        {text}
      </div>
    </div>
  );
}

// ── Inline Title Editor ──────────────────────────────────────────
function TitleEditor({ initialTitle, memoryId, onSave }: {
  initialTitle: string;
  memoryId: string;
  onSave: (newTitle: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialTitle);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) inputRef.current?.focus(); }, [editing]);

  const save = useCallback(async () => {
    const trimmed = value.trim();
    if (!trimmed || trimmed === initialTitle) { setEditing(false); setValue(initialTitle); return; }
    setSaving(true);
    try {
      await apiPatch(`/api/v1/memories/${memoryId}/title`, { encryptedTitle: trimmed, isTitleAiGenerated: false });
      onSave(trimmed);
      setEditing(false);
    } catch { /* non-fatal */ } finally { setSaving(false); }
  }, [value, initialTitle, memoryId, onSave]);

  if (!editing) return (
    <div className="flex items-start gap-3 group">
      <h1 className="text-2xl md:text-3xl font-bold leading-tight" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>{value}</h1>
      <button onClick={() => setEditing(true)} className="opacity-0 group-hover:opacity-100 transition-opacity mt-1 p-1.5 rounded-lg" style={{ color: 'var(--text-muted)' }} title="Edit title">
        <PenLine size={15} />
      </button>
    </div>
  );

  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setEditing(false); setValue(initialTitle); } }}
        className="flex-1 text-2xl font-bold bg-transparent outline-none border-b-2 pb-1"
        style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif', borderColor: 'var(--accent-gold)' }}
        maxLength={500}
      />
      <button onClick={save} disabled={saving} className="p-2 rounded-lg" style={{ color: '#4caf72' }} title="Save"><Check size={16} /></button>
      <button onClick={() => { setEditing(false); setValue(initialTitle); }} className="p-2 rounded-lg" style={{ color: 'var(--text-muted)' }} title="Cancel"><X size={16} /></button>
    </div>
  );
}

// ── Delete Confirm Modal ─────────────────────────────────────────
function DeleteModal({ title, onConfirm, onCancel, deleting }: {
  title: string;
  onConfirm: () => void;
  onCancel: () => void;
  deleting: boolean;
}) {
  return (
    <div
      role="presentation"
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget && !deleting) onCancel(); }}
    >
      <div className="modal-card w-full max-w-sm rounded-3xl border p-6" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-warm)' }}>
        <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(232,80,48,0.12)' }}>
          <Trash2 size={22} style={{ color: '#e85030' }} />
        </div>
        <h2 className="text-lg font-bold text-center mb-2" style={{ color: 'var(--foreground)' }}>Delete Memory?</h2>
        <p className="text-sm text-center mb-1" style={{ color: 'var(--text-muted)' }}>
          This removes
        </p>
        <p className="text-sm text-center font-medium mb-5 truncate px-2" style={{ color: 'var(--foreground)' }}>
          &ldquo;{title}&rdquo;
        </p>
        <p className="text-xs text-center mb-6" style={{ color: 'var(--text-muted)' }}>
          The memory record and its stored audio, text, and photos are deleted, and the space is returned to your vault. Backups and derived AI data are not yet covered — see ADR-0004. This cannot be undone.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={deleting}
            className="flex-1 py-3 rounded-xl text-sm border transition-colors"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 py-3 rounded-xl text-sm font-semibold transition-all"
            style={{ background: deleting ? 'var(--border-warm)' : '#e85030', color: '#fff', opacity: deleting ? 0.7 : 1 }}
          >
            {deleting ? 'Deleting…' : 'Delete Memory'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Edit Details Modal ───────────────────────────────────────────
function EditDetailsModal({ memory, onSave, onClose }: {
  memory: Memory;
  onSave: (updated: Partial<Memory>) => void;
  onClose: () => void;
}) {
  const year = new Date(memory.memorizedAt).getFullYear();
  const [title, setTitle] = useState(memory.encryptedTitle);
  const [dateInput, setDateInput] = useState(String(year));
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  function parseDateToISO(raw: string): string {
    const t = raw.trim();
    if (/^\d{4}$/.test(t)) return new Date(`${t}-01-01T00:00:00.000Z`).toISOString();
    const d = new Date(t);
    if (!isNaN(d.getTime())) return d.toISOString();
    return new Date().toISOString();
  }

  async function handleSave() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) { setErr('Title cannot be empty.'); return; }
    setSaving(true);
    setErr('');
    try {
      const body: Record<string, unknown> = {
        encryptedTitle: trimmedTitle,
        memorizedAt: parseDateToISO(dateInput),
      };
      if (city.trim()) body['city'] = city.trim();
      if (country.trim()) body['country'] = country.trim();

      await apiPatch(`/api/v1/memories/${memory.id}/details`, body);
      onSave({
        encryptedTitle: trimmedTitle,
        memorizedAt: body['memorizedAt'] as string,
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="presentation"
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div className="modal-card w-full max-w-md rounded-3xl border p-6" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-warm)' }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>Edit Memory Details</h2>
          {!saving && (
            <button onClick={onClose} className="p-1.5 rounded-lg" style={{ color: 'var(--text-muted)' }}>
              <X size={16} />
            </button>
          )}
        </div>

        {err && (
          <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-xl text-xs" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
            <AlertCircle size={13} />{err}
          </div>
        )}

        <div className="flex flex-col gap-4 mb-6">
          {/* Title */}
          <div>
            <label htmlFor="memory-title" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>Memory title</label>
            <input id="memory-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-sm px-4 py-3 rounded-xl outline-none border"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
              maxLength={500}
              autoFocus
            />
          </div>
          {/* When */}
          <div>
            <label htmlFor="when-did-this-happen" className="text-xs mb-1.5 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Calendar size={11} /> When did this happen?
            </label>
            <input id="when-did-this-happen"
              type="text"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              placeholder="e.g. 1987, June 1990"
              className="w-full text-sm px-4 py-3 rounded-xl outline-none border"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>
          {/* Location */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="city" className="text-xs mb-1.5 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <MapPin size={11} /> City
              </label>
              <input id="city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Kathmandu"
                className="w-full text-sm px-3 py-2.5 rounded-xl outline-none border"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
              />
            </div>
            <div>
              <label htmlFor="country" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>Country</label>
              <input id="country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g. Nepal"
                className="w-full text-sm px-3 py-2.5 rounded-xl outline-none border"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={onClose} disabled={saving} className="flex-1 py-3 rounded-xl text-sm border" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3 rounded-xl text-sm font-semibold"
            style={{ background: saving ? 'var(--border-warm)' : 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────
export default function MemoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const memoryId = params?.id as string;

  const [memory, setMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [narratingLang, setNarratingLang] = useState<string | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  // T17: share link state
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    if (!memoryId) return;
    apiGet<{ success: boolean; data: Memory }>(`/api/v1/memories/${memoryId}`)
      .then((res) => { setMemory(res.data); setLoading(false); })
      .catch((err) => { setError(err instanceof Error ? err.message : 'Failed to load memory'); setLoading(false); });
  }, [memoryId]);

  const handleTitleSave = useCallback((newTitle: string) => {
    if (memory) setMemory({ ...memory, encryptedTitle: newTitle });
  }, [memory]);

  const handleDetailsSave = useCallback((updated: Partial<Memory>) => {
    if (memory) setMemory({ ...memory, ...updated });
  }, [memory]);

  async function handleShare() {
    if (!memory) return;
    setSharing(true);
    try {
      const data = await apiPost<{ shareUrl?: string }>(`/api/v1/memories/${memory.id}/share`, {});
      if (data.shareUrl) {
        setShareUrl(data.shareUrl);
        await navigator.clipboard.writeText(data.shareUrl).catch(() => {/* clipboard may not be available */});
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 3000);
      }
    } catch {
      // Non-fatal
    } finally {
      setSharing(false);
    }
  }

  async function handleDelete() {
    if (!memory) return;
    setDeleting(true);
    try {
      await apiDelete(`/api/v1/memories/${memory.id}`);
      router.push('/vault/timeline');
    } catch (e) {
      setDeleting(false);
      setShowDelete(false);
      setError(e instanceof Error ? e.message : 'Failed to delete. Try again.');
    }
  }

  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <Loader2 size={16} className="animate-spin" /> Loading memory…
      </div>
    );
  }

  if (error || !memory) {
    return (
      <div className="p-6 md:p-10 max-w-3xl">
        <Link href="/vault/timeline" className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back to Timeline
        </Link>
        <div className="px-4 py-3 rounded-xl flex items-start gap-3 text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error || 'Memory not found'}</span>
        </div>
        <button onClick={() => router.back()} className="mt-4 text-sm" style={{ color: 'var(--accent-gold)' }}>← Go back</button>
      </div>
    );
  }

  const audioItem = memory.mediaItems.find((m) => m.mediaType === 'AUDIO');
  const textItem = memory.mediaItems.find((m) => m.mediaType === 'TEXT' || m.mimeType === 'text/plain');
  // T07: cover is sortOrder=-1 PHOTO; regular photos have sortOrder >= 0
  const coverItem = memory.mediaItems.find((m) => m.mediaType === 'PHOTO' && m.sortOrder === -1);
  const photoItems = memory.mediaItems.filter((m) => m.mediaType === 'PHOTO' && m.sortOrder !== -1);
  const year = new Date(memory.memorizedAt).getFullYear();
  const recordedYear = new Date(memory.createdAt).getFullYear();
  const locationLabel = [memory.city, memory.country].filter(Boolean).join(', ');
  const existingNarration = memory.narrations.find((n) => n.languageCode === selectedLang);

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!memory) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await apiUpload(`/api/v1/memories/${memory.id}/cover`, formData);
      // Reload memory to refresh the cover and its signed URL
      const refreshed = await apiGet<{ success: boolean; data: Memory }>(`/api/v1/memories/${memory.id}`);
      setMemory(refreshed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover upload failed.');
    }
    e.target.value = '';
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl">

      {/* T07 — Cover Image Hero */}
      {coverItem ? (
        <div className="relative mb-6 rounded-3xl overflow-hidden" style={{ height: 220 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverItem.url}
            alt="Memory cover"
            className="w-full h-full object-cover"
            crossOrigin="anonymous"
          />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, transparent 40%, rgba(13,13,13,0.85))' }} />
          <label className="absolute bottom-4 right-4 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs cursor-pointer font-medium"
            style={{ background: 'rgba(13,13,13,0.7)', color: 'rgba(255,255,255,0.8)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}>
            <ImagePlus size={12} /> Change cover
            <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
          </label>
        </div>
      ) : (
        <label className="flex items-center gap-2 mb-6 px-4 py-2.5 rounded-xl border border-dashed cursor-pointer w-fit text-xs transition-colors"
          style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}>
          <ImagePlus size={14} /> Add cover image
          <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
        </label>
      )}

      {/* Back + action bar */}
      <div className="flex items-center justify-between mb-6">
        <Link href="/vault/timeline" className="inline-flex items-center gap-1.5 text-sm transition-colors" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back to Timeline
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowEdit(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-colors"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--surface)' }}
            title="Edit memory details"
            aria-label="Edit memory details"
          >
            <Settings2 size={13} /> Edit
          </button>
          {/* T17 — Share button */}
          <button
            onClick={handleShare}
            disabled={sharing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-colors"
            style={{ borderColor: 'var(--border)', color: shareCopied ? '#4caf72' : 'var(--text-muted)', background: 'var(--surface)' }}
            title="Create share link"
          >
            {shareCopied ? <CheckCircle2 size={13} /> : <Share2 size={13} />}
            {shareCopied ? 'Copied!' : sharing ? 'Sharing…' : 'Share'}
          </button>
          <button
            onClick={() => setShowDelete(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-colors"
            style={{ borderColor: 'rgba(232,80,48,0.3)', color: '#e85030', background: 'rgba(232,80,48,0.05)' }}
            title="Delete this memory"
            aria-label="Delete this memory"
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </div>

      {/* T17 — Share URL banner */}
      {shareUrl && (
        <div className="mb-5 flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ background: 'rgba(76,175,114,0.06)', borderColor: 'rgba(76,175,114,0.25)' }}>
          <CheckCircle2 size={14} style={{ color: '#4caf72', flexShrink: 0 }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium mb-0.5" style={{ color: '#4caf72' }}>Share link created — valid for 7 days</p>
            <p className="text-xs font-mono truncate" style={{ color: 'var(--text-muted)' }}>{shareUrl}</p>
          </div>
          <button
            onClick={() => { navigator.clipboard.writeText(shareUrl).catch(() => {}); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs border flex-shrink-0"
            style={{ borderColor: 'rgba(76,175,114,0.3)', color: '#4caf72' }}
          >
            <Copy size={11} /> {shareCopied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl flex items-start gap-3 text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Header */}
      <div className="mb-7">
        <div className="mb-3">
          <TitleEditor initialTitle={memory.encryptedTitle} memoryId={memory.id} onSave={handleTitleSave} />
        </div>
        <div className="flex flex-wrap gap-3 text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1"><Calendar size={12} /> Memory from {year}</span>
          {locationLabel && (
            <span className="flex items-center gap-1"><MapPin size={12} /> {locationLabel}</span>
          )}
          <span className="flex items-center gap-1">
            {textItem ? <FileText size={12} /> : <Mic size={12} />}
            {textItem ? 'Written' : 'Recorded'} {recordedYear}
          </span>
          <span className="px-2 py-0.5 rounded-full" style={{
            background: memory.status === 'READY' ? 'rgba(76,175,114,0.12)' : 'rgba(201,168,76,0.1)',
            color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)',
          }}>
            {memory.status === 'READY' ? '● Ready' : `● ${memory.status}`}
          </span>
          {memory.isMinorTagged && (
            <span className="px-2 py-0.5 rounded-full" style={{ background: 'rgba(232,80,48,0.1)', color: '#e85030' }}>🔒 Minor protected</span>
          )}
          {memory.isTitleAiGenerated && (
            <span className="px-2 py-0.5 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>🤖 AI title</span>
          )}
        </div>
      </div>

      {/* Text Story */}
      {textItem && <div className="mb-5"><StoryText src={textItem.url} /></div>}

      {/* Audio Player */}
      {audioItem && <div className="mb-5"><AudioPlayer src={audioItem.url} /></div>}

      {/* No media */}
      {!audioItem && !textItem && (
        <div className="mb-5 p-5 rounded-2xl border text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <FileText size={24} style={{ color: 'var(--border-warm)', margin: '0 auto 8px' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No content attached yet.</p>
          <Link href="/record" className="text-xs mt-2 inline-block" style={{ color: 'var(--accent-gold)' }}>+ Add a recording or story</Link>
        </div>
      )}

      {/* AI Narration */}
      <div className="p-5 rounded-2xl border mb-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 mb-3">
          <Globe size={15} style={{ color: 'var(--accent-gold)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>AI Narration Prototype</span>
          <span className="text-xs px-2 py-0.5 rounded-full ml-auto" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>20 target languages</span>
        </div>
        <p className="text-xs mb-4 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Language selection and job state are scaffolded; durable narration generation is not connected yet.
        </p>
        <div className="flex flex-wrap gap-1.5 mb-4">
          {LANGUAGES.map((lang) => {
            const has = memory.narrations.some((n) => n.languageCode === lang.code);
            return (
              <button
                key={lang.code}
                onClick={() => setSelectedLang(lang.code)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-all"
                style={{
                  borderColor: selectedLang === lang.code ? 'var(--accent-gold)' : 'var(--border)',
                  color: selectedLang === lang.code ? 'var(--accent-gold)' : 'var(--text-muted)',
                  background: selectedLang === lang.code ? 'rgba(201,168,76,0.08)' : 'transparent',
                }}
              >
                {lang.flag} {lang.name}{has ? ' ✓' : ''}
              </button>
            );
          })}
        </div>
        {existingNarration ? (
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'rgba(76,175,114,0.06)', border: '1px solid rgba(76,175,114,0.2)' }}>
            <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'rgba(76,175,114,0.2)' }}>
              <Mic size={13} style={{ color: '#4caf72' }} />
            </div>
            <p className="text-xs" style={{ color: '#4caf72' }}>
              Narration ready in {LANGUAGES.find(l => l.code === existingNarration.languageCode)?.name}
              {existingNarration.isVoiceClone ? ' · Voice clone' : ' · AI voice'}
            </p>
          </div>
        ) : narratingLang === selectedLang ? (
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.2)' }}>
            <div className="w-7 h-7 rounded-full flex items-center justify-center narrating" style={{ background: 'var(--accent-gold)' }}>
              <Mic size={13} style={{ color: '#0d0d0d' }} />
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>Narrating in {LANGUAGES.find(l => l.code === narratingLang)?.name}…</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>AI narration available in V1</p>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setNarratingLang(selectedLang)}
            className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Globe size={15} /> Narrate in {LANGUAGES.find(l => l.code === selectedLang)?.name}
          </button>
        )}
      </div>

      {/* Photos */}
      {photoItems.length > 0 && (
        <div className="mb-5">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--foreground)' }}>Photos ({photoItems.length})</h3>
          <div className="grid grid-cols-2 gap-3">
            {photoItems.map((photo) => (
              <div key={photo.id} className="aspect-square rounded-2xl border overflow-hidden" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Attached to ${memory.encryptedTitle}`} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} crossOrigin="anonymous" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* T27 — Transcript View */}
      {!textItem && (
        <div className="p-5 rounded-2xl border mb-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2 mb-2">
            <FileText size={14} style={{ color: 'var(--accent-gold)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Transcript</h3>
            <span className="text-xs ml-auto px-2 py-0.5 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>V1</span>
          </div>
          {memory.transcriptAvailable ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              ✓ Transcript is available. Full read-back powered by Whisper AI is coming in V1.
            </p>
          ) : (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Auto-transcription with Whisper AI ships in V1. Once live, every voice recording gets
              a searchable, readable transcript in its original language plus translations.
            </p>
          )}
        </div>
      )}

      {/* T08 — Age-Lock Badge */}
      {memory.ageLockType ? (
        <div className="flex items-center gap-3 p-4 rounded-2xl border mb-5"
          style={{ borderColor: 'rgba(201,168,76,0.3)', background: 'rgba(201,168,76,0.06)' }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(201,168,76,0.15)' }}>
            <Lock size={16} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold" style={{ color: 'var(--accent-gold)' }}>
              Time Lock Active — {memory.ageLockType}
            </p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {memory.ageLockDate
                ? `Unlocks on ${new Date(memory.ageLockDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`
                : 'Unlocks on a future date or life event'}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 p-4 rounded-2xl border mb-5"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--surface-2)' }}>
            <Unlock size={16} style={{ color: 'var(--text-muted)' }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>No time lock</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Seal this memory — hidden until a date, age, or life event you choose.
            </p>
          </div>
          <span className="text-xs px-2 py-1 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>V1</span>
        </div>
      )}

      {/* Delete modal */}
      {showDelete && (
        <DeleteModal
          title={memory.encryptedTitle}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
          deleting={deleting}
        />
      )}

      {/* Edit details modal */}
      {showEdit && (
        <EditDetailsModal
          memory={memory}
          onSave={handleDetailsSave}
          onClose={() => setShowEdit(false)}
        />
      )}
    </div>
  );
}
