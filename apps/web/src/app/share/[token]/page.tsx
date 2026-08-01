/**
 * T17 — Public Share Page
 * Read-only view of a shared memory. No auth required. Token-gated, 7-day expiry.
 */
'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Mic, Calendar, Clock, AlertCircle, Play, Pause } from 'lucide-react';
import { API_BASE } from '@/lib/devSession';
import Link from 'next/link';

const API = API_BASE;

interface SharedMemory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  mediaItems: {
    mediaType: string;
    /** Signed, time-limited URL from the API. Raw storage keys are not shared. */
    url: string;
    sortOrder: number;
    mimeType: string | null;
  }[];
}

interface ShareResponse {
  ok: boolean;
  memory: SharedMemory;
  expiresAt: string;
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function SharePage() {
  const params = useParams();
  const token = params?.token as string;

  const [data, setData] = useState<ShareResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Audio player state
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  // useRef, not useState: the Audio element is an imperative handle, never
  // rendered. This was previously a useState tuple written to in place
  // (`audioRef[0] = audio`), which mutates a value React owns.
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/v1/share/${token}`)
      .then((r) => r.json())
      .then((d: ShareResponse & { error?: string }) => {
        if (d.error) { setError(d.error); }
        else { setData(d); }
        setLoading(false);
      })
      .catch(() => { setError('Failed to load this memory.'); setLoading(false); });
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)' }}>
        <div className="flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          Loading shared memory…
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'var(--background)' }}>
        <div className="max-w-sm w-full text-center">
          <div className="text-5xl mb-4">🔒</div>
          <h1 className="text-xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>Link unavailable</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {error || 'This share link is invalid or has expired.'}
          </p>
        </div>
      </div>
    );
  }

  const { memory, expiresAt } = data;
  const audioItem = memory.mediaItems.find((m) => m.mediaType === 'AUDIO');
  const textItem = memory.mediaItems.find((m) => m.mediaType === 'TEXT' || m.mimeType === 'text/plain');
  const coverItem = memory.mediaItems.find((m) => m.mediaType === 'PHOTO' && m.sortOrder === -1);
  const year = new Date(memory.memorizedAt).getFullYear();

  function initAudio() {
    if (!audioItem) return;
    const audio = audioRef.current ?? new Audio(audioItem.url);
    if (!audioRef.current) {
      audioRef.current = audio;
      audio.addEventListener('timeupdate', () => {
        setCurrentTime(audio.currentTime);
        setProgress(audio.duration ? (audio.currentTime / audio.duration) * 100 : 0);
      });
      audio.addEventListener('loadedmetadata', () => setDuration(audio.duration));
      audio.addEventListener('ended', () => { setPlaying(false); setProgress(100); });
    }
    return audio;
  }

  function togglePlay() {
    const audio = initAudio();
    if (!audio) return;
    if (playing) { audio.pause(); setPlaying(false); }
    else { audio.play().then(() => setPlaying(true)).catch(() => {}); }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      {/* Top bar */}
      <div className="border-b px-6 py-4 flex items-center justify-between" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--accent-gold)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <div style={{ width: 2, height: 7, background: '#0d0d0d', borderRadius: 1 }} />
              <div style={{ width: 2, height: 12, background: '#0d0d0d', borderRadius: 1 }} />
              <div style={{ width: 2, height: 7, background: '#0d0d0d', borderRadius: 1 }} />
            </div>
          </div>
          <span className="text-sm font-bold" style={{ color: 'var(--foreground)' }}>EchoVault</span>
        </div>
        <span className="text-xs px-2 py-1 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
          Shared Memory
        </span>
      </div>

      <div className="max-w-2xl mx-auto p-6 md:p-10">
        {/* Cover image */}
        {coverItem && (
          <div className="relative mb-6 rounded-3xl overflow-hidden" style={{ height: 200 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverItem.url}
              alt="Memory cover"
              className="w-full h-full object-cover"
              crossOrigin="anonymous"
            />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, transparent 40%, rgba(13,13,13,0.8))' }} />
          </div>
        )}

        {/* Title */}
        <h1 className="text-3xl font-bold mb-3" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          {memory.encryptedTitle}
        </h1>
        <div className="flex items-center gap-3 text-xs mb-8" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1"><Calendar size={12} /> Memory from {year}</span>
          {audioItem && <span className="flex items-center gap-1"><Mic size={12} /> Voice recording</span>}
          <span className="flex items-center gap-1 ml-auto">
            <Clock size={11} />
            Expires {new Date(expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>

        {/* Text story */}
        {textItem && (
          <div className="p-5 rounded-2xl border mb-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <TextStoryViewer src={textItem.url} />
          </div>
        )}

        {/* Audio player */}
        {audioItem && (
          <div className="p-5 rounded-2xl border mb-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Mic size={13} style={{ color: 'var(--accent-gold)' }} />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Voice Recording</span>
              {duration > 0 && <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>{formatTime(duration)}</span>}
            </div>
            <button className="relative h-6 mb-4 rounded-full overflow-hidden cursor-pointer" style={{ background: 'var(--border)' }}
              type="button"
              onClick={(e) => {
                const audio = initAudio();
                if (!audio?.duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
              }}>
              <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${progress}%`, background: 'rgba(201,168,76,0.4)' }} />
            </button>
            <div className="flex items-center gap-3">
              <button onClick={togglePlay} className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ background: 'var(--accent-gold)' }}>
                {playing
                  ? <Pause size={16} fill="#0d0d0d" stroke="none" />
                  : <Play size={16} fill="#0d0d0d" stroke="none" style={{ marginLeft: 2 }} />}
              </button>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>{formatTime(currentTime)}</span>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center py-6 border-t mt-8" style={{ borderColor: 'var(--border)' }}>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Shared via EchoVault — Where Memories Live Forever.
          </p>
          <Link href="/" className="text-xs mt-1 inline-block" style={{ color: 'var(--accent-gold)' }}>
            Create your own memory vault →
          </Link>
        </div>
      </div>
    </div>
  );
}

function TextStoryViewer({ src }: { src: string }) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    // The signed media URL serves the stored file directly.
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('unavailable'))))
      .then((content) => { setText(content); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  }, [src]);

  if (loading) return <p className="text-xs animate-pulse" style={{ color: 'var(--text-muted)' }}>Loading story…</p>;
  if (error || !text) return (
    <p className="text-xs flex items-center gap-1" style={{ color: '#e85030' }}>
      <AlertCircle size={12} /> Could not load story text.
    </p>
  );
  return <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--foreground)' }}>{text}</p>;
}
