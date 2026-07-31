/**
 * Record Memory page — capture audio, add context, save as a real memory.
 * Wired to POST /api/v1/memories and POST /api/v1/media/upload.
 * Client component to handle browser MediaRecorder API.
 */
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Square, Upload, MapPin, Calendar, User, CheckCircle, AlertCircle } from 'lucide-react';
import { apiPost, getDevVaultId } from '@/lib/devSession';

type RecordState = 'idle' | 'recording' | 'recorded' | 'saving' | 'saved' | 'error';

const SUPPORTED_LANGUAGES = [
  { code: 'ne-NP', name: 'Nepali — नेपाली' },
  { code: 'en-US', name: 'English' },
  { code: 'hi-IN', name: 'Hindi — हिन्दी' },
  { code: 'es-ES', name: 'Spanish — Español' },
  { code: 'fr-FR', name: 'French — Français' },
  { code: 'de-DE', name: 'German — Deutsch' },
  { code: 'ja-JP', name: 'Japanese — 日本語' },
  { code: 'ko-KR', name: 'Korean — 한국어' },
  { code: 'zh-CN', name: 'Chinese — 中文' },
  { code: 'ar-SA', name: 'Arabic — العربية' },
  { code: 'pt-BR', name: 'Portuguese — Português' },
  { code: 'ru-RU', name: 'Russian — Русский' },
  { code: 'it-IT', name: 'Italian — Italiano' },
  { code: 'tr-TR', name: 'Turkish — Türkçe' },
  { code: 'vi-VN', name: 'Vietnamese — Tiếng Việt' },
  { code: 'th-TH', name: 'Thai — ภาษาไทย' },
  { code: 'bn-BD', name: 'Bengali — বাংলা' },
  { code: 'ur-PK', name: 'Urdu — اردو' },
  { code: 'sw-KE', name: 'Swahili — Kiswahili' },
  { code: 'id-ID', name: 'Indonesian — Bahasa Indonesia' },
];

/** Parse a loose date string like "1987", "June 1990", "March 15 2001" into ISO string */
function parseDateInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return new Date().toISOString();
  // Year only
  if (/^\d{4}$/.test(trimmed)) return new Date(`${trimmed}-01-01T00:00:00.000Z`).toISOString();
  // Try native parse
  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) return d.toISOString();
  // Fallback — today
  return new Date().toISOString();
}

export default function RecordPage() {
  const router = useRouter();
  const [state, setState] = useState<RecordState>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [title, setTitle] = useState('');
  const [person, setPerson] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [location, setLocation] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedMemoryId, setSavedMemoryId] = useState<string | null>(null);

  // MediaRecorder state
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<Blob | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  // Clear timer on unmount
  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        audioRef.current = new Blob(chunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        setState('recorded');
      };

      recorder.start(250); // collect every 250ms
      mediaRecorderRef.current = recorder;
      setState('recording');
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((p) => p + 1), 1000);
    } catch {
      setErrorMsg('Microphone access denied. Please allow microphone permission and try again.');
      setState('error');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    mediaRecorderRef.current?.stop();
  }, []);

  const reRecord = useCallback(() => {
    audioRef.current = null;
    setElapsed(0);
    setState('idle');
  }, []);

  async function handleSave() {
    const vaultId = getDevVaultId();
    if (!vaultId) {
      setErrorMsg('No vault found. Please sign up first.');
      setState('error');
      return;
    }

    const audioBlob = audioRef.current ?? (uploadedFile ? uploadedFile : null);
    if (!audioBlob && !uploadedFile) {
      setErrorMsg('Please record audio or upload a file first.');
      setState('error');
      return;
    }

    setState('saving');
    setErrorMsg('');

    try {
      // 1. Create memory metadata row
      const memoryTitle = title.trim() || (person.trim() ? `${person.trim()}'s Memory` : 'Untitled Memory');
      const memorizedAt = parseDateInput(dateInput);

      // Parse location into city/country parts
      const locationParts = location.trim().split(',').map((s) => s.trim());
      const city = locationParts[0] || null;
      const country = locationParts[1] || null;

      interface CreateMemoryResponse {
        success: boolean;
        data: { memoryId: string };
      }

      const result = await apiPost<CreateMemoryResponse>('/api/v1/memories', {
        vaultId,
        encryptedTitle: memoryTitle, // In dev mode: plaintext (encryption comes in V1)
        memorizedAt,
        city,
        country,
        isMinorTagged: false,
      });

      const memoryId = result.data.memoryId;

      // 2. Upload audio file if present
      const fileToUpload = audioRef.current
        ? new File([audioRef.current], 'recording.webm', { type: 'audio/webm' })
        : uploadedFile;

      if (fileToUpload) {
        const formData = new FormData();
        formData.append('file', fileToUpload);
        formData.append('memoryId', memoryId);
        formData.append('vaultId', vaultId);
        formData.append('mediaType', 'AUDIO');

        // Media upload — if it fails we still have the memory row, just no audio yet
        try {
          const uploadRes = await fetch('http://localhost:3000/api/v1/media/upload', {
            method: 'POST',
            body: formData,
          });
          if (!uploadRes.ok) {
            console.warn('Audio upload failed but memory was created:', await uploadRes.text());
          }
        } catch (uploadErr) {
          // Non-fatal — memory exists, audio missing
          console.warn('Audio upload error (non-fatal):', uploadErr);
        }
      }

      setSavedMemoryId(memoryId);
      setState('saved');

      // Auto-navigate to the new memory after short delay
      setTimeout(() => router.push(`/vault/memory/${memoryId}`), 1500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save memory. Is the API running?');
      setState('error');
    }
  }

  // ── Saved state ─────────────────────────────────────────────
  if (state === 'saved') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: 'rgba(76,175,114,0.15)' }}>
            <CheckCircle size={32} style={{ color: '#4caf72' }} />
          </div>
          <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>Memory Saved</h2>
          <p className="text-sm mb-2" style={{ color: 'var(--text-muted)' }}>
            Your memory has been saved to your vault.
          </p>
          <p className="text-xs font-mono" style={{ color: 'var(--accent-gold)' }}>
            ID: {savedMemoryId}
          </p>
          <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>Taking you there now...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
          Record a Memory
        </h1>
        <p style={{ color: 'var(--text-muted)' }}>
          Ask a question. Let them tell their story. Hit record.
        </p>
      </div>

      {/* Error */}
      {state === 'error' && errorMsg && (
        <div className="mb-6 px-4 py-3 rounded-xl flex items-start gap-3 text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Recorder */}
      <div className="p-8 rounded-3xl border mb-6 text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        {/* Timer */}
        <div className="text-4xl font-mono mb-6 tabular-nums" style={{ color: state === 'recording' ? 'var(--accent-gold)' : 'var(--text-muted)' }}>
          {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
        </div>

        {/* Waveform */}
        <div className="flex items-center justify-center gap-0.5 mb-8 h-12">
          {Array.from({ length: 40 }).map((_, i) => (
            <div
              key={i}
              className={state === 'recording' ? 'narrating' : ''}
              style={{
                width: 3,
                height: state === 'recording' ? `${20 + Math.sin(i * 0.4) * 16}px` : state === 'recorded' ? `${8 + Math.sin(i * 0.4) * 10}px` : '6px',
                background: state === 'recording' ? 'var(--accent-gold)' : state === 'recorded' ? 'var(--border-warm)' : 'var(--border)',
                borderRadius: 2,
                transition: 'height 0.1s ease',
                animationDelay: `${i * 0.04}s`,
              }}
            />
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4">
          {state === 'idle' && (
            <button
              onClick={startRecording}
              className="w-20 h-20 rounded-full flex items-center justify-center transition-all hover:scale-105"
              style={{ background: 'var(--accent-gold)' }}
            >
              <Mic size={28} style={{ color: '#0d0d0d' }} />
            </button>
          )}
          {state === 'recording' && (
            <button
              onClick={stopRecording}
              className="w-20 h-20 rounded-full flex items-center justify-center transition-all hover:scale-105"
              style={{ background: '#e85030' }}
            >
              <Square size={24} fill="#fff" stroke="none" />
            </button>
          )}
          {(state === 'recorded' || state === 'error') && (
            <div className="flex gap-3">
              <button
                onClick={reRecord}
                className="px-5 py-2.5 rounded-xl text-sm border transition-colors"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
              >
                Re-record
              </button>
              <span className="text-xs self-center" style={{ color: 'var(--accent-gold)' }}>
                {elapsed}s recorded ✓
              </span>
            </div>
          )}
        </div>

        {state === 'idle' && (
          <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>
            Tap the microphone to begin recording
          </p>
        )}
      </div>

      {/* Or upload audio file */}
      <div className="flex items-center gap-3 mb-6">
        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>or upload existing audio / video</span>
        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
      </div>

      <label className="flex items-center justify-center gap-3 p-5 rounded-2xl border border-dashed cursor-pointer transition-colors mb-8" style={{ borderColor: uploadedFile ? 'var(--accent-gold)' : 'var(--border-warm)', color: uploadedFile ? 'var(--accent-gold)' : 'var(--text-muted)' }}>
        <Upload size={18} />
        <span className="text-sm">
          {uploadedFile ? `✓ ${uploadedFile.name}` : 'Upload audio or video file'}
        </span>
        <input
          type="file"
          accept="audio/*,video/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) { setUploadedFile(f); setState('recorded'); }
          }}
        />
      </label>

      {/* Memory context */}
      <div className="rounded-2xl border p-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h3 className="text-base font-semibold mb-5" style={{ color: 'var(--foreground)' }}>Memory Details</h3>

        <div className="flex flex-col gap-4">
          {/* Title */}
          <div className="flex items-center gap-3">
            <span style={{ color: 'var(--text-muted)', fontSize: 13, width: 16, textAlign: 'center' }}>✏</span>
            <input
              type="text"
              placeholder="Memory title (or leave blank — we'll name it)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none border-b pb-2 transition-colors"
              style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Person */}
          <div className="flex items-center gap-3">
            <User size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Who is telling this story? (e.g. Dad, Grandma)"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none border-b pb-2 transition-colors"
              style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Date */}
          <div className="flex items-center gap-3">
            <Calendar size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="When did this memory happen? (e.g. 1987, June 1990)"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none border-b pb-2 transition-colors"
              style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Location */}
          <div className="flex items-center gap-3">
            <MapPin size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Where? (e.g. Kathmandu, Nepal)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none border-b pb-2 transition-colors"
              style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Narration language */}
          <div className="pt-2">
            <label className="text-xs mb-2 block" style={{ color: 'var(--text-muted)' }}>
              AI Narration Language (applied when AI is enabled)
            </label>
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="w-full bg-transparent text-sm border rounded-xl px-3 py-2.5 outline-none"
              style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)', background: 'var(--surface-2)' }}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} style={{ background: 'var(--surface-2)', color: 'var(--foreground)' }}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          {/* Photo upload */}
          <label className="flex items-center gap-3 p-3 rounded-xl border border-dashed cursor-pointer transition-colors mt-1" style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}>
            <Upload size={15} />
            <span className="text-xs">Attach photos to this memory (coming soon)</span>
            <input type="file" accept="image/*" multiple className="hidden" disabled />
          </label>
        </div>

        <button
          onClick={handleSave}
          disabled={state === 'saving' || (state !== 'recorded' && state !== 'error' && !uploadedFile)}
          className="w-full mt-6 py-3.5 rounded-xl text-sm font-semibold transition-all"
          style={{
            background: state === 'saving' ? 'var(--border-warm)' : 'var(--accent-gold)',
            color: '#0d0d0d',
            opacity: (state === 'saving' || (state !== 'recorded' && state !== 'error' && !uploadedFile)) ? 0.6 : 1,
            cursor: state === 'saving' ? 'wait' : 'pointer',
          }}
        >
          {state === 'saving' ? '⏳ Saving to vault...' : '💾 Save Memory'}
        </button>

        {state !== 'recorded' && state !== 'error' && !uploadedFile && (
          <p className="text-xs text-center mt-2" style={{ color: 'var(--text-muted)' }}>
            Record audio or upload a file first
          </p>
        )}
      </div>
    </div>
  );
}
