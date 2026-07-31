/**
 * Memory Detail Page — the heart of EchoVault.
 *
 * Loads a single memory from the real API.
 * Shows audio controls, AI narration, photos, transcript.
 */
'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Play, Pause, Globe, MapPin, Calendar, ChevronLeft, Mic, Lock, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { apiGet } from '@/lib/devSession';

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

interface MemoryResponse {
  success: boolean;
  data: Memory;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

export default function MemoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const memoryId = params?.id as string;

  const [memory, setMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [narratingLang, setNarratingLang] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!memoryId) return;
    apiGet<MemoryResponse>(`/api/v1/memories/${memoryId}`)
      .then((res) => { setMemory(res.data); setLoading(false); })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load memory');
        setLoading(false);
      });
  }, [memoryId]);

  // Wire up audio element if memory has audio
  useEffect(() => {
    const audioItem = memory?.mediaItems.find((m) => m.mediaType === 'AUDIO');
    if (!audioItem) return;

    // In dev mode: audio is served from /dev-media/
    const audioUrl = `http://localhost:3000/dev-media/${audioItem.storageKey}`;
    const audio = new Audio(audioUrl);
    audioRef.current = audio;

    audio.onended = () => {
      setIsPlaying(false);
      setProgress(100);
      if (progressInterval.current) clearInterval(progressInterval.current);
    };

    return () => {
      audio.pause();
      if (progressInterval.current) clearInterval(progressInterval.current);
    };
  }, [memory]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      if (progressInterval.current) clearInterval(progressInterval.current);
      setIsPlaying(false);
    } else {
      audio.play().catch(() => {/* audio might not exist in dev */});
      setIsPlaying(true);
      progressInterval.current = setInterval(() => {
        if (audio.duration) {
          setProgress((audio.currentTime / audio.duration) * 100);
        }
      }, 200);
    }
  }

  // ── Loading ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <Loader2 size={16} className="animate-spin" />
        Loading memory...
      </div>
    );
  }

  // ── Error ────────────────────────────────────────────────────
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
  const photoItems = memory.mediaItems.filter((m) => m.mediaType === 'PHOTO');
  const year = new Date(memory.memorizedAt).getFullYear();
  const recordedYear = new Date(memory.createdAt).getFullYear();
  const existingNarration = memory.narrations.find((n) => n.languageCode === selectedLang);

  return (
    <div className="p-6 md:p-10 max-w-3xl">

      {/* Back */}
      <Link
        href="/vault/timeline"
        className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors"
        style={{ color: 'var(--text-muted)' }}
      >
        <ChevronLeft size={16} /> Back to Timeline
      </Link>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h1 className="text-2xl md:text-3xl font-bold leading-tight" style={{ color: 'var(--foreground)' }}>
            {memory.encryptedTitle}
          </h1>
          {memory.isTitleAiGenerated && (
            <span className="text-xs px-2 py-0.5 rounded-full flex-shrink-0 mt-1" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
              🤖 AI title
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-4 text-sm" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1.5"><Calendar size={13} /> {year}</span>
          <span className="flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full"
            style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
            <Mic size={10} /> Recorded {recordedYear}
          </span>
          {memory.isMinorTagged && (
            <span className="text-xs px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(232,80,48,0.1)', color: '#e85030' }}>
              🔒 Minor protected
            </span>
          )}
        </div>
        {/* Dev mode: show status */}
        <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          Status: <span style={{ color: memory.status === 'READY' ? '#4caf72' : 'var(--accent-gold)' }}>{memory.status}</span>
          {' · '}Memory ID: <code className="font-mono text-xs">{memory.id}</code>
        </div>
      </div>

      {/* Audio Player */}
      <div className="p-6 rounded-2xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
          Original Recording
          {audioItem?.durationSeconds ? ` · ${formatDuration(audioItem.durationSeconds)}` : ''}
          {!audioItem && <span style={{ color: 'var(--accent-gold)' }}> · No audio attached yet</span>}
        </p>

        {/* Waveform */}
        <div className="flex items-center gap-0.5 mb-4 h-10">
          {Array.from({ length: 60 }).map((_, i) => {
            const filled = (i / 60) * 100 < progress;
            return (
              <div
                key={i}
                style={{
                  width: 2.5,
                  height: `${8 + Math.sin(i * 0.5) * 8 + (i % 7) * 1.5}px`,
                  background: filled ? 'var(--accent-gold)' : 'var(--border-warm)',
                  borderRadius: 1,
                }}
              />
            );
          })}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4">
          <button
            onClick={togglePlay}
            disabled={!audioItem}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
            style={{ background: audioItem ? 'var(--accent-gold)' : 'var(--border)', opacity: audioItem ? 1 : 0.5 }}
          >
            {isPlaying
              ? <Pause size={16} fill="#0d0d0d" stroke="none" />
              : <Play size={16} fill="#0d0d0d" stroke="none" style={{ marginLeft: 2 }} />
            }
          </button>

          {/* Progress bar */}
          <div className="flex-1 relative h-1 rounded-full" style={{ background: 'var(--border-warm)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: 'var(--accent-gold)' }} />
          </div>

          <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {audioItem?.durationSeconds ? formatDuration(audioItem.durationSeconds) : '--:--'}
          </span>
        </div>
      </div>

      {/* AI Narration */}
      <div className="p-6 rounded-2xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 mb-4">
          <Globe size={16} style={{ color: 'var(--accent-gold)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
            AI Narration
          </h3>
          <span className="text-xs px-2 py-0.5 rounded-full ml-auto" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
            20 languages
          </span>
        </div>

        <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
          Listen to this memory narrated in any language — so your whole family can hear it in their mother tongue.
        </p>

        {/* Language selector */}
        <div className="flex flex-wrap gap-2 mb-4">
          {LANGUAGES.map((lang) => {
            const hasNarration = memory.narrations.some((n) => n.languageCode === lang.code);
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
                <span>{lang.flag}</span>
                {lang.name}
                {hasNarration && <span>·✓</span>}
              </button>
            );
          })}
        </div>

        {existingNarration ? (
          <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: 'rgba(76,175,114,0.06)', border: '1px solid rgba(76,175,114,0.2)' }}>
            <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(76,175,114,0.2)' }}>
              <Mic size={14} style={{ color: '#4caf72' }} />
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: '#4caf72' }}>
                Narration available in {LANGUAGES.find(l => l.code === existingNarration.languageCode)?.name}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {existingNarration.isVoiceClone ? 'Voice clone' : 'AI voice'} · tap to play
              </p>
            </div>
          </div>
        ) : narratingLang === selectedLang ? (
          <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.2)' }}>
            <div className="w-8 h-8 rounded-full flex items-center justify-center narrating" style={{ background: 'var(--accent-gold)' }}>
              <Mic size={14} style={{ color: '#0d0d0d' }} />
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>
                Narrating in {LANGUAGES.find(l => l.code === narratingLang)?.name}...
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>AI voice · 🔧 AI service not running in dev mode</p>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setNarratingLang(selectedLang)}
            className="w-full py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Globe size={16} />
            Narrate in {LANGUAGES.find(l => l.code === selectedLang)?.name}
          </button>
        )}
      </div>

      {/* Photo Gallery */}
      {photoItems.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--foreground)' }}>Photos ({photoItems.length})</h3>
          <div className="grid grid-cols-2 gap-3">
            {photoItems.map((photo) => (
              <div
                key={photo.id}
                className="aspect-square rounded-2xl border flex items-center justify-center"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {/* In dev mode: try to load the photo directly */}
                <img
                  src={`http://localhost:3000/dev-media/${photo.storageKey}`}
                  alt="Memory photo"
                  className="w-full h-full object-cover rounded-2xl"
                  onError={(e) => {
                    // Fallback placeholder if image not found
                    (e.target as HTMLImageElement).style.display = 'none';
                    e.currentTarget.parentElement!.innerHTML = '<div class="text-center p-4"><div style="font-size:24px">📷</div><p class="text-xs mt-1" style="color:var(--text-muted)">Photo</p></div>';
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transcript */}
      {memory.transcriptAvailable && (
        <div className="p-6 rounded-2xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--foreground)' }}>Transcript</h3>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Transcript is available for this memory. Full text will be shown after AI processing is complete.
          </p>
        </div>
      )}

      {/* No media yet */}
      {memory.mediaItems.length === 0 && (
        <div className="p-5 rounded-2xl border mb-6 text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No media files attached to this memory yet.
          </p>
          <Link href="/record" className="text-sm mt-2 inline-block" style={{ color: 'var(--accent-gold)' }}>
            + Add audio or photos
          </Link>
        </div>
      )}

      {/* Age lock notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl border" style={{ borderColor: 'var(--border)', background: 'rgba(201,168,76,0.04)' }}>
        <Lock size={14} style={{ color: 'var(--text-muted)', marginTop: 2 }} />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {memory.ageLockType
            ? `🔒 This memory has a time lock (${memory.ageLockType}). It will unlock on ${memory.ageLockDate ? new Date(memory.ageLockDate).toLocaleDateString() : 'a future date'}.`
            : 'You can seal this memory with a time lock — hidden until a date you choose. Perfect for letters to future grandchildren.'}
        </p>
      </div>

    </div>
  );
}
