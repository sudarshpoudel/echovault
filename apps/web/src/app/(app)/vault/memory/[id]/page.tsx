/**
 * Memory Detail Page — the heart of EchoVault.
 * Audio playback, written stories, narration, inline title edit, photos.
 */
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Play, Pause, Globe, Calendar, ChevronLeft, Mic,
  Lock, AlertCircle, Loader2, FileText, Volume2, VolumeX,
  PenLine, Check, X, BookOpen,
} from 'lucide-react';
import Link from 'next/link';
import { apiGet, apiPost } from '@/lib/devSession';

const API = 'http://localhost:3000';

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

// ── Audio Player Component ──────────────────────────────────────
function AudioPlayer({ storageKey }: { storageKey: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState('');

  const audioUrl = `${API}/dev-media/${encodeURIComponent(storageKey)}`;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress(audio.duration ? (audio.currentTime / audio.duration) * 100 : 0);
    };
    const onLoadedMetadata = () => setDuration(audio.duration);
    const onEnded = () => { setPlaying(false); setProgress(100); };
    const onError = () => setAudioError('Could not load audio. The file may not exist yet.');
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

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) { audio.pause(); setPlaying(false); }
    else { audio.play().then(() => setPlaying(true)).catch(() => setAudioError('Playback blocked. Try clicking the page first.')); }
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = pct * audio.duration;
  }

  return (
    <div className="p-5 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={audioRef} src={audioUrl} preload="metadata" muted={muted} crossOrigin="anonymous" />

      <div className="flex items-center gap-2 mb-4">
        <Mic size={13} style={{ color: 'var(--accent-gold)' }} />
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Original Recording</span>
        {duration > 0 && <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>{formatTime(duration)}</span>}
      </div>

      {audioError && (
        <p className="text-xs px-3 py-2 rounded-lg mb-3" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030' }}>
          {audioError}
        </p>
      )}

      <div
        className="relative h-8 mb-4 cursor-pointer rounded-lg overflow-hidden"
        style={{ background: 'var(--border)' }}
        onClick={seek}
      >
        <div className="absolute inset-y-0 left-0 transition-none" style={{ width: `${progress}%`, background: 'rgba(201,168,76,0.25)' }} />
        <div className="absolute inset-0 flex items-center justify-center gap-px px-2">
          {Array.from({ length: 55 }).map((_, i) => {
            const filled = (i / 55) * 100 < progress;
            const h = 4 + Math.sin(i * 0.7) * 8 + (i % 5) * 1.2;
            return (
              <div key={i} style={{ width: 2, height: `${h}px`, background: filled ? 'var(--accent-gold)' : 'var(--border-warm)', borderRadius: 1, flexShrink: 0 }} />
            );
          })}
        </div>
        {progress > 0 && progress < 100 && (
          <div className="absolute top-0 bottom-0 w-0.5" style={{ left: `${progress}%`, background: 'var(--accent-gold)', transform: 'translateX(-50%)' }} />
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-105 flex-shrink-0"
          style={{ background: 'var(--accent-gold)' }}
        >
          {playing
            ? <Pause size={16} fill="#0d0d0d" stroke="none" />
            : <Play size={16} fill="#0d0d0d" stroke="none" style={{ marginLeft: 2 }} />}
        </button>
        <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)', minWidth: 36 }}>
          {formatTime(currentTime)}
        </span>
        <div className="flex-1" />
        <button
          onClick={() => setMuted(!muted)}
          className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
          style={{ color: muted ? '#e85030' : 'var(--text-muted)' }}
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
      </div>
    </div>
  );
}

// ── Story Text Component ────────────────────────────────────────
function StoryText({ storageKey }: { storageKey: string }) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/api/v1/media/text/${encodeURIComponent(storageKey)}`)
      .then((r) => r.json())
      .then((d) => { if (d.ok && d.content) setText(d.content); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [storageKey]);

  if (loading) return (
    <div className="p-5 rounded-2xl border flex items-center gap-3 text-sm" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
      <Loader2 size={14} className="animate-spin" />
      Loading story…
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
        <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
          {text.trim().split(/\s+/).length} words
        </span>
      </div>
      <div
        className="text-sm leading-relaxed whitespace-pre-wrap"
        style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif', lineHeight: 1.9 }}
      >
        {text}
      </div>
    </div>
  );
}

// ── Inline Title Editor ─────────────────────────────────────────
function TitleEditor({
  initialTitle,
  memoryId,
  onSave,
}: {
  initialTitle: string;
  memoryId: string;
  onSave: (newTitle: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialTitle);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const save = useCallback(async () => {
    const trimmed = value.trim();
    if (!trimmed || trimmed === initialTitle) { setEditing(false); setValue(initialTitle); return; }
    setSaving(true);
    try {
      await fetch(`http://localhost:3000/api/v1/memories/${memoryId}/title`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-dev-auth': 'true' },
        body: JSON.stringify({ encryptedTitle: trimmed, isTitleAiGenerated: false }),
      });
      onSave(trimmed);
      setEditing(false);
    } catch {
      // Non-fatal
    } finally {
      setSaving(false);
    }
  }, [value, initialTitle, memoryId, onSave]);

  if (!editing) {
    return (
      <div className="flex items-start gap-3 group">
        <h1 className="text-2xl md:text-3xl font-bold leading-tight" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          {value}
        </h1>
        <button
          onClick={() => setEditing(true)}
          className="opacity-0 group-hover:opacity-100 transition-opacity mt-1 p-1.5 rounded-lg"
          style={{ color: 'var(--text-muted)' }}
          title="Edit title"
        >
          <PenLine size={15} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setEditing(false); setValue(initialTitle); } }}
        className="flex-1 text-2xl font-bold bg-transparent outline-none border-b-2 pb-1"
        style={{
          color: 'var(--foreground)',
          fontFamily: 'Georgia, serif',
          borderColor: 'var(--accent-gold)',
        }}
        maxLength={500}
      />
      <button
        onClick={save}
        disabled={saving}
        className="p-2 rounded-lg transition-colors"
        style={{ color: '#4caf72' }}
        title="Save"
      >
        <Check size={16} />
      </button>
      <button
        onClick={() => { setEditing(false); setValue(initialTitle); }}
        className="p-2 rounded-lg transition-colors"
        style={{ color: 'var(--text-muted)' }}
        title="Cancel"
      >
        <X size={16} />
      </button>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────
export default function MemoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const memoryId = params?.id as string;

  const [memory, setMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [narratingLang, setNarratingLang] = useState<string | null>(null);

  useEffect(() => {
    if (!memoryId) return;
    apiGet<{ success: boolean; data: Memory }>(`/api/v1/memories/${memoryId}`)
      .then((res) => { setMemory(res.data); setLoading(false); })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load memory');
        setLoading(false);
      });
  }, [memoryId]);

  const handleTitleSave = useCallback((newTitle: string) => {
    if (memory) setMemory({ ...memory, encryptedTitle: newTitle });
  }, [memory]);

  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <Loader2 size={16} className="animate-spin" />
        Loading memory…
      </div>
    );
  }

  if (error || !memory) {
    return (
      <div className="p-6 md:p-10 max-w-3xl">
        <Link href="/vault/timeline" className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back to Timeline
        </Link>
        <div className="px-4 py-3 rounded-xl flex items-start gap-3 text-sm"
          style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error || 'Memory not found'}</span>
        </div>
        <button onClick={() => router.back()} className="mt-4 text-sm" style={{ color: 'var(--accent-gold)' }}>← Go back</button>
      </div>
    );
  }

  const audioItem = memory.mediaItems.find((m) => m.mediaType === 'AUDIO');
  const textItem = memory.mediaItems.find((m) => m.mediaType === 'TEXT' || m.mimeType === 'text/plain');
  const photoItems = memory.mediaItems.filter((m) => m.mediaType === 'PHOTO');
  const year = new Date(memory.memorizedAt).getFullYear();
  const recordedYear = new Date(memory.createdAt).getFullYear();
  const existingNarration = memory.narrations.find((n) => n.languageCode === selectedLang);

  return (
    <div className="p-6 md:p-10 max-w-3xl">

      {/* Back */}
      <Link href="/vault/timeline" className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors" style={{ color: 'var(--text-muted)' }}>
        <ChevronLeft size={16} /> Back to Timeline
      </Link>

      {/* Header */}
      <div className="mb-7">
        <div className="mb-3">
          <TitleEditor initialTitle={memory.encryptedTitle} memoryId={memory.id} onSave={handleTitleSave} />
        </div>
        <div className="flex flex-wrap gap-3 text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1"><Calendar size={12} /> Memory from {year}</span>
          <span className="flex items-center gap-1">
            {textItem ? <FileText size={12} /> : <Mic size={12} />}
            {textItem ? 'Written' : 'Recorded'} {recordedYear}
          </span>
          <span
            className="px-2 py-0.5 rounded-full"
            style={{
              background: memory.status === 'READY' ? 'rgba(76,175,114,0.12)' : 'rgba(201,168,76,0.1)',
              color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)',
            }}
          >
            {memory.status === 'READY' ? '● Ready' : `● ${memory.status}`}
          </span>
          {memory.isMinorTagged && (
            <span className="px-2 py-0.5 rounded-full" style={{ background: 'rgba(232,80,48,0.1)', color: '#e85030' }}>
              🔒 Minor protected
            </span>
          )}
          {memory.isTitleAiGenerated && (
            <span className="px-2 py-0.5 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
              🤖 AI title
            </span>
          )}
        </div>
      </div>

      {/* ── Text Story (if text memory) ───────────────────── */}
      {textItem && (
        <div className="mb-5">
          <StoryText storageKey={textItem.storageKey} />
        </div>
      )}

      {/* ── Audio Player (if audio memory) ───────────────── */}
      {audioItem && (
        <div className="mb-5">
          <AudioPlayer storageKey={audioItem.storageKey} />
        </div>
      )}

      {/* Empty state — no media */}
      {!audioItem && !textItem && (
        <div className="mb-5 p-5 rounded-2xl border text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <FileText size={24} style={{ color: 'var(--border-warm)', margin: '0 auto 8px' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No content attached to this memory yet.</p>
          <Link href="/record" className="text-xs mt-2 inline-block" style={{ color: 'var(--accent-gold)' }}>+ Add a recording or story</Link>
        </div>
      )}

      {/* ── AI Narration ─────────────────────────────────── */}
      <div className="p-5 rounded-2xl border mb-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 mb-3">
          <Globe size={15} style={{ color: 'var(--accent-gold)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>AI Narration</span>
          <span className="text-xs px-2 py-0.5 rounded-full ml-auto" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
            20 languages
          </span>
        </div>

        <p className="text-xs mb-4 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Hear this memory narrated in any language — so your whole family can hear it in their mother tongue.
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
              <p className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>
                Narrating in {LANGUAGES.find(l => l.code === narratingLang)?.name}…
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>AI narration available in V1</p>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setNarratingLang(selectedLang)}
            className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Globe size={15} />
            Narrate in {LANGUAGES.find(l => l.code === selectedLang)?.name}
          </button>
        )}
      </div>

      {/* ── Photos ───────────────────────────────────────── */}
      {photoItems.length > 0 && (
        <div className="mb-5">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--foreground)' }}>Photos ({photoItems.length})</h3>
          <div className="grid grid-cols-2 gap-3">
            {photoItems.map((photo) => (
              <div key={photo.id} className="aspect-square rounded-2xl border overflow-hidden" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${API}/dev-media/${encodeURIComponent(photo.storageKey)}`}
                  alt="Memory photo"
                  className="w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  crossOrigin="anonymous"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Transcript placeholder ────────────────────────── */}
      {memory.transcriptAvailable && !textItem && (
        <div className="p-5 rounded-2xl border mb-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2 mb-2">
            <FileText size={14} style={{ color: 'var(--accent-gold)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Transcript</h3>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Transcript is available. Full text will be shown once AI processing completes (V1).
          </p>
        </div>
      )}

      {/* ── Time Lock info ────────────────────────────────── */}
      <div className="flex items-start gap-3 p-4 rounded-xl border" style={{ borderColor: 'var(--border)', background: 'rgba(201,168,76,0.03)' }}>
        <Lock size={13} style={{ color: 'var(--text-muted)', marginTop: 2 }} />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {memory.ageLockType
            ? `🔒 Time lock active (${memory.ageLockType}). Unlocks ${memory.ageLockDate ? new Date(memory.ageLockDate).toLocaleDateString() : 'on a future date'}.`
            : 'Seal this memory with a time lock — hidden until a date you choose. Coming in V1.'}
        </p>
      </div>

    </div>
  );
}
