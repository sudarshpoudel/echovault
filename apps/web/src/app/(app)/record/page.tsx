/**
 * Record Memory page — three modes: Audio, Write, Upload.
 * Supports ?quick=1 for "Before I Forget" instant-capture (T10).
 */
'use client';

import { useState, useRef, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mic, Square, Upload, MapPin, Calendar, User,
  CheckCircle, AlertCircle, PenLine, FileAudio, Zap,
} from 'lucide-react';
import { apiPost, apiUpload, getDevVaultId } from '@/lib/devSession';

type RecordMode = 'audio' | 'text' | 'upload';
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

const TEXT_PROMPTS = [
  'The story of how they met…',
  'A memory from their childhood…',
  'The day everything changed…',
  'A tradition we always kept…',
  'Something I never want to forget…',
  'Words they always said…',
  'A place that meant everything…',
  'A lesson they passed down…',
];

// T14 — Ask Your Family prompt library
const FAMILY_PROMPTS: { category: string; emoji: string; questions: string[] }[] = [
  {
    category: 'Childhood',
    emoji: '🧒',
    questions: [
      'What did your house look like when you were growing up?',
      'Who was your best friend as a child and what did you do together?',
      'What was your favourite meal your mother cooked?',
      'What games did you play outside as a child?',
      'What was school like for you? Who was your favourite teacher?',
      'What did you want to be when you grew up?',
      'What is the earliest memory you have?',
    ],
  },
  {
    category: 'Family',
    emoji: '👨‍👩‍👧',
    questions: [
      'How did you and your partner first meet?',
      'What was your wedding day like?',
      'What were you feeling when you became a parent for the first time?',
      'What did your parents teach you about life?',
      'Tell me about your grandparents — where did they come from?',
      'What family traditions did you keep from your parents?',
      'Was there a moment that brought the family together?',
    ],
  },
  {
    category: 'Heritage',
    emoji: '🌍',
    questions: [
      'Why did your family leave their home country?',
      'What was the journey to a new country like?',
      'What do you miss most about where you grew up?',
      'What traditions or festivals did your family always celebrate?',
      'What language did your grandparents speak at home?',
      'What stories were passed down in your family?',
      'What cultural foods, songs, or customs do you want to preserve?',
    ],
  },
  {
    category: 'Life',
    emoji: '⭐',
    questions: [
      'What is the proudest moment of your life?',
      'What is the hardest thing you have ever been through?',
      'What decision changed the course of your life?',
      'What do you wish you had known at 20?',
      'What has brought you the most joy?',
      'If you could go back to one day, which would it be?',
      'What do you most want your grandchildren to know about you?',
    ],
  },
  {
    category: 'Work',
    emoji: '💼',
    questions: [
      'What was your first job and what did you learn from it?',
      'What was the most meaningful work you ever did?',
      'Tell me about a colleague or boss who changed how you saw things.',
      'What sacrifice did you make for your career?',
      'What work are you most proud of?',
    ],
  },
  {
    category: 'Places',
    emoji: '📍',
    questions: [
      'What place do you love most in the world?',
      'Tell me about your childhood home — describe every room.',
      'What was a journey or trip that stayed with you?',
      'What place do you dream of going back to?',
      'Which place shaped who you are?',
    ],
  },
];

function parseDateInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return new Date().toISOString();
  if (/^\d{4}$/.test(trimmed)) return new Date(`${trimmed}-01-01T00:00:00.000Z`).toISOString();
  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) return d.toISOString();
  return new Date().toISOString();
}

// Rotate through prompts
function useRotatingPrompt() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((p) => (p + 1) % TEXT_PROMPTS.length), 5000);
    return () => clearInterval(t);
  }, []);
  return TEXT_PROMPTS[idx];
}

interface CreateMemoryResponse {
  success: boolean;
  data: { memoryId: string };
}

/**
 * useSearchParams() opts a component out of static prerendering, and Next requires
 * an explicit Suspense boundary to mark where that bail-out happens. Without it
 * `next build` fails while prerendering /record, so the production build could not
 * complete at all — dev mode never surfaces this.
 */
export default function RecordPage() {
  return (
    <Suspense fallback={<RecordPageFallback />}>
      <RecordPageContent />
    </Suspense>
  );
}

function RecordPageFallback() {
  return (
    <div className="p-6 md:p-10 max-w-2xl">
      <div className="h-8 w-48 rounded-lg mb-3" style={{ background: 'var(--surface)' }} />
      <div className="h-4 w-72 rounded-lg" style={{ background: 'var(--surface)' }} />
    </div>
  );
}

function RecordPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // T10: ?quick=1 → "Before I Forget" — instant-capture mode (Write tab, autofilled title)
  const isQuickMode = searchParams?.get('quick') === '1';
  const [mode, setMode] = useState<RecordMode>(isQuickMode ? 'text' : 'audio');
  const [state, setState] = useState<RecordState>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [title, setTitle] = useState(
    isQuickMode ? `Quick Memory — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''
  );
  const [person, setPerson] = useState('');
  const [dateInput, setDateInput] = useState(isQuickMode ? String(new Date().getFullYear()) : '');
  const [location, setLocation] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedMemoryId, setSavedMemoryId] = useState<string | null>(null);

  // Text mode
  const [storyText, setStoryText] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const placeholder = useRotatingPrompt();

  // Audio mode
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<Blob | null>(null);
  // The recorded Blob stays in a ref so buffering does not re-render, but whether
  // one exists drives what the UI shows — that is render state. Reading
  // audioRef.current during render made the Save button depend on a value React
  // does not track, so it could show the wrong thing until some other state
  // change happened to re-render.
  const [hasRecording, setHasRecording] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Upload mode
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  // T12: photo attachments during memory creation
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);

  // T14: Ask Your Family panel
  const [showPrompts, setShowPrompts] = useState(false);
  const [promptCategory, setPromptCategory] = useState(0);

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  function switchMode(m: RecordMode) {
    // Reset audio state when switching away from audio
    if (m !== 'audio') {
      audioRef.current = null;
      setHasRecording(false);
      setElapsed(0);
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      mediaRecorderRef.current?.stop();
    }
    if (m !== 'upload') setUploadedFile(null);
    if (m !== 'text') setStoryText('');
    setState('idle');
    setMode(m);
  }

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        audioRef.current = new Blob(chunksRef.current, { type: 'audio/webm' });
        setHasRecording(true);
        stream.getTracks().forEach((t) => t.stop());
        setState('recorded');
      };
      recorder.start(250);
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
    setHasRecording(false);
    setElapsed(0);
    setState('idle');
  }, []);

  function handleTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const v = e.target.value;
    setStoryText(v);
    setWordCount(v.trim() ? v.trim().split(/\s+/).length : 0);
    if (v.trim().length > 0) setState('recorded');
    else setState('idle');
  }

  // Determine if save is ready
  const canSave = state !== 'saving' && (
    (mode === 'audio' && hasRecording) ||
    (mode === 'text' && storyText.trim().length > 10) ||
    (mode === 'upload' && uploadedFile !== null)
  );

  async function handleSave() {
    const vaultId = getDevVaultId();
    if (!vaultId) {
      setErrorMsg('No vault found. Please sign up first.');
      setState('error');
      return;
    }

    setState('saving');
    setErrorMsg('');

    try {
      const memoryTitle = title.trim() || (person.trim() ? `${person.trim()}'s Memory` : 'Untitled Memory');
      const memorizedAt = parseDateInput(dateInput);
      const locationParts = location.trim().split(',').map((s) => s.trim());
      const city = locationParts[0] || null;
      const country = locationParts[1] || null;

      // 1. Create memory row
      const result = await apiPost<CreateMemoryResponse>('/api/v1/memories', {
        vaultId,
        encryptedTitle: memoryTitle,
        memorizedAt,
        city,
        country,
        isMinorTagged: false,
      });

      const memoryId = result.data.memoryId;

      if (mode === 'text') {
        // 2a. Save text body — wrap in FormData so the upload endpoint can handle it uniformly
        const formData = new FormData();
        const textBlob = new Blob([storyText], { type: 'text/plain' });
        const textFile = new File([textBlob], 'story.txt', { type: 'text/plain' });
        formData.append('file', textFile);
        formData.append('memoryId', memoryId);
        formData.append('vaultId', vaultId);
        formData.append('mediaType', 'TEXT');
        try {
          await apiUpload('/api/v1/media/upload', formData);
        } catch {
          // Non-fatal — memory row exists
        }
      } else {
        // 2b. Upload audio/video file
        const fileToUpload = mode === 'audio' && audioRef.current
          ? new File([audioRef.current], 'recording.webm', { type: 'audio/webm' })
          : uploadedFile;

        if (fileToUpload) {
          const formData = new FormData();
          formData.append('file', fileToUpload);
          formData.append('memoryId', memoryId);
          formData.append('vaultId', vaultId);
          formData.append('mediaType', 'AUDIO');
          try {
            await apiUpload('/api/v1/media/upload', formData);
          } catch (uploadErr) {
            console.warn('Upload error (non-fatal):', uploadErr);
          }
        }
      }

      // T12: upload attached photos (non-fatal — memory row already exists)
      for (const photoFile of photoFiles) {
        const fd = new FormData();
        fd.append('file', photoFile);
        fd.append('memoryId', memoryId);
        fd.append('vaultId', vaultId);
        fd.append('mediaType', 'PHOTO');
        try {
          await apiUpload('/api/v1/media/upload', fd);
        } catch {
          // Non-fatal
        }
      }

      setSavedMemoryId(memoryId);
      setState('saved');
      setTimeout(() => router.push(`/vault/memory/${memoryId}`), 1500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save memory. Is the API running?');
      setState('error');
    }
  }

  // ── Saved state ──────────────────────────────────────────────
  if (state === 'saved') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
            style={{ background: 'rgba(76,175,114,0.15)' }}>
            <CheckCircle size={32} style={{ color: '#4caf72' }} />
          </div>
          <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>Memory Preserved</h2>
          <p className="text-sm mb-2" style={{ color: 'var(--text-muted)' }}>
            Safely stored in your vault.
          </p>
          <p className="text-xs font-mono" style={{ color: 'var(--accent-gold)' }}>
            ID: {savedMemoryId}
          </p>
          <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>Opening memory…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl">
      {/* Header */}
      <div className="mb-7">
        {isQuickMode ? (
          <>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--accent-gold)' }}>
                <Zap size={14} style={{ color: '#0d0d0d' }} />
              </div>
              <span className="text-xs font-semibold px-2 py-1 rounded-full" style={{ background: 'rgba(201,168,76,0.12)', color: 'var(--accent-gold)' }}>
                Before I Forget
              </span>
            </div>
            <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
              Capture it now
            </h1>
            <p style={{ color: 'var(--text-muted)' }}>
              Don&apos;t overthink it — just write it down. Add details later.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
              Add a Memory
            </h1>
            <p style={{ color: 'var(--text-muted)' }}>
              Record a voice, write a story, or upload a file.
            </p>
          </>
        )}
      </div>

      {/* Error */}
      {state === 'error' && errorMsg && (
        <div className="mb-5 px-4 py-3 rounded-xl flex items-start gap-3 text-sm"
          style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030', border: '1px solid rgba(232,80,48,0.2)' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── Mode Tabs ──────────────────────────────────────── */}
      <div className="flex items-center gap-1 mb-6 p-1 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)', width: 'fit-content' }}>
        {([
          { id: 'audio' as RecordMode, label: 'Voice', icon: Mic },
          { id: 'text' as RecordMode, label: 'Write', icon: PenLine },
          { id: 'upload' as RecordMode, label: 'Upload', icon: FileAudio },
        ] as { id: RecordMode; label: string; icon: React.ComponentType<{ size?: number }> }[]).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => switchMode(id)}
            className={`memory-tab flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium${mode === id ? ' active' : ''}`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* ── Audio Mode ─────────────────────────────────────── */}
      {mode === 'audio' && (
        <div className="p-8 rounded-3xl border mb-6 text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          {/* Timer */}
          <div className="text-4xl font-mono mb-6 tabular-nums"
            style={{ color: state === 'recording' ? 'var(--accent-gold)' : 'var(--text-muted)' }}>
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
                  height: state === 'recording'
                    ? `${20 + Math.sin(i * 0.4) * 16}px`
                    : state === 'recorded'
                    ? `${8 + Math.sin(i * 0.4) * 10}px`
                    : '6px',
                  background: state === 'recording'
                    ? 'var(--accent-gold)'
                    : state === 'recorded'
                    ? 'var(--border-warm)'
                    : 'var(--border)',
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
            {(state === 'recorded' || state === 'error') && hasRecording && (
              <div className="flex gap-3 items-center">
                <button
                  onClick={reRecord}
                  className="px-5 py-2.5 rounded-xl text-sm border transition-colors"
                  style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
                >
                  Re-record
                </button>
                <span className="text-xs" style={{ color: 'var(--accent-gold)' }}>
                  {elapsed}s recorded ✓
                </span>
              </div>
            )}
          </div>

          {state === 'idle' && (
            <p className="text-xs mt-5" style={{ color: 'var(--text-muted)' }}>
              Tap the microphone to begin · Your voice is never sent anywhere without your permission
            </p>
          )}
        </div>
      )}

      {/* ── Text / Write Mode ──────────────────────────────── */}
      {mode === 'text' && (
        <div className="rounded-3xl border mb-6 overflow-hidden" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          {/* Writing area */}
          <div className="p-6 pb-2">
            <textarea
              className="story-textarea text-base"
              rows={12}
              placeholder={`${placeholder}`}
              value={storyText}
              onChange={handleTextChange}
              autoFocus
              maxLength={50000}
            />
          </div>
          {/* Footer bar */}
          <div className="px-6 pb-4 flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {wordCount > 0 ? `${wordCount} word${wordCount === 1 ? '' : 's'}` : 'Start writing…'}
            </span>
            {storyText.trim().length > 0 && storyText.trim().length < 10 && (
              <span className="text-xs" style={{ color: 'var(--accent-warm)' }}>
                Write at least a sentence to save
              </span>
            )}
            {storyText.trim().length >= 10 && (
              <span className="text-xs" style={{ color: '#4caf72' }}>✓ Ready to save</span>
            )}
          </div>
          {/* Divider + prompts */}
          <div className="border-t px-6 py-4" style={{ borderColor: 'var(--border)' }}>
            <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>Story starters</p>
            <div className="flex flex-wrap gap-2">
              {TEXT_PROMPTS.slice(0, 4).map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    const prefix = p.slice(0, -1) + ' ';
                    setStoryText(storyText ? storyText + '\n\n' + prefix : prefix);
                    if ((storyText + prefix).trim().length >= 10) setState('recorded');
                  }}
                  className="text-xs px-3 py-1.5 rounded-full border transition-colors"
                  style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Upload Mode ────────────────────────────────────── */}
      {mode === 'upload' && (
        <label
          className="flex flex-col items-center justify-center gap-3 p-10 rounded-3xl border-2 border-dashed cursor-pointer transition-colors mb-6"
          style={{
            borderColor: uploadedFile ? 'var(--accent-gold)' : 'var(--border-warm)',
            color: uploadedFile ? 'var(--accent-gold)' : 'var(--text-muted)',
            background: 'var(--surface)',
          }}
        >
          <Upload size={28} style={{ opacity: 0.7 }} />
          <div className="text-center">
            <p className="text-sm font-medium">
              {uploadedFile ? `✓ ${uploadedFile.name}` : 'Drop a file or click to browse'}
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Audio, video, voice memos, scanned letters, WhatsApp exports
            </p>
          </div>
          <input
            type="file"
            accept="audio/*,video/*,text/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) { setUploadedFile(f); setState('recorded'); }
            }}
          />
        </label>
      )}

      {/* T14 — Ask Your Family prompt library */}
      <div className="rounded-2xl border mb-6 overflow-hidden" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <button
          onClick={() => setShowPrompts(!showPrompts)}
          className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold transition-colors"
          style={{ color: 'var(--foreground)' }}
        >
          <span className="flex items-center gap-2">
            <span>💬</span> Ask Your Family
            <span className="text-xs font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              {FAMILY_PROMPTS.reduce((acc, c) => acc + c.questions.length, 0)}+ questions to spark stories
            </span>
          </span>
          <span style={{ color: 'var(--text-muted)', transform: showPrompts ? 'rotate(180deg)' : undefined, display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
        </button>

        {showPrompts && (
          <div className="border-t px-5 pb-5" style={{ borderColor: 'var(--border)' }}>
            {/* Category tabs */}
            <div className="flex flex-wrap gap-1.5 pt-4 mb-4">
              {FAMILY_PROMPTS.map((cat, i) => (
                <button
                  key={cat.category}
                  onClick={() => setPromptCategory(i)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs border transition-colors"
                  style={{
                    borderColor: promptCategory === i ? 'var(--accent-gold)' : 'var(--border)',
                    color: promptCategory === i ? 'var(--accent-gold)' : 'var(--text-muted)',
                    background: promptCategory === i ? 'rgba(201,168,76,0.08)' : 'transparent',
                  }}
                >
                  {cat.emoji} {cat.category}
                </button>
              ))}
            </div>

            {/* Questions */}
            <div className="flex flex-col gap-2">
              {FAMILY_PROMPTS[promptCategory].questions.map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    // In Write mode: prepend the question as context. In audio/upload: copy to title field.
                    if (mode === 'text') {
                      const prefix = `Q: ${q}\n\nA: `;
                      setStoryText(storyText ? storyText + '\n\n' + prefix : prefix);
                      if ((storyText + prefix).length >= 10) setState('recorded');
                    } else {
                      setTitle(q.replace(/\?$/, ''));
                    }
                    setShowPrompts(false);
                  }}
                  className="text-left text-sm px-4 py-3 rounded-xl border transition-all memory-glow"
                  style={{ borderColor: 'var(--border)', color: 'var(--foreground)', background: 'var(--surface-2)' }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Memory Details ─────────────────────────────────── */}
      <div className="rounded-2xl border p-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h3 className="text-base font-semibold mb-5" style={{ color: 'var(--foreground)' }}>Memory Details</h3>

        <div className="flex flex-col gap-4">
          {/* Title */}
          <div className="flex items-center gap-3">
            <span style={{ color: 'var(--text-muted)', fontSize: 14, width: 16, textAlign: 'center' }}>✏</span>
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
              placeholder="Who is this memory about? (e.g. Dad, Grandma, Both)"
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
              placeholder="When did this happen? (e.g. 1987, June 1990, March 2001)"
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

          {/* Language */}
          <div className="pt-1">
            <label htmlFor="ai-narration-language" className="text-xs mb-2 block" style={{ color: 'var(--text-muted)' }}>
              AI Narration Language
            </label>
            <select id="ai-narration-language"
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="w-full bg-transparent text-sm border rounded-xl px-3 py-2.5 outline-none"
              style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)', background: 'var(--surface-2)' }}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}
                  style={{ background: 'var(--surface-2)', color: 'var(--foreground)' }}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          {/* T12 — Photo attach (real) */}
          <div className="mt-1">
            <label
              className="flex items-center gap-3 p-3 rounded-xl border border-dashed cursor-pointer transition-colors"
              style={{ borderColor: photoFiles.length > 0 ? 'var(--accent-gold)' : 'var(--border-warm)', color: photoFiles.length > 0 ? 'var(--accent-gold)' : 'var(--text-muted)' }}
            >
              <Upload size={14} />
              <span className="text-xs">
                {photoFiles.length > 0 ? `${photoFiles.length} photo${photoFiles.length > 1 ? 's' : ''} selected` : 'Attach photos to this memory'}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  setPhotoFiles((prev) => [...prev, ...files].slice(0, 20)); // max 20 photos
                }}
              />
            </label>
            {photoFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {photoFiles.map((f, i) => (
                  <div key={i} className="relative group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={URL.createObjectURL(f)}
                      alt={f.name}
                      className="w-14 h-14 rounded-lg object-cover border"
                      style={{ borderColor: 'var(--border)' }}
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoFiles((prev) => prev.filter((_, j) => j !== i))}
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-xs"
                      style={{ background: '#e85030', color: '#fff' }}
                    >×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={!canSave}
          className="w-full mt-6 py-3.5 rounded-xl text-sm font-semibold transition-all"
          style={{
            background: state === 'saving' ? 'var(--border-warm)' : 'var(--accent-gold)',
            color: '#0d0d0d',
            opacity: !canSave ? 0.55 : 1,
            cursor: state === 'saving' ? 'wait' : canSave ? 'pointer' : 'not-allowed',
          }}
        >
          {state === 'saving'
            ? '⏳ Preserving memory…'
            : mode === 'text'
            ? '💾 Save Story'
            : mode === 'upload'
            ? '💾 Upload & Save'
            : '💾 Save Recording'}
        </button>

        {!canSave && state !== 'saving' && (
          <p className="text-xs text-center mt-2" style={{ color: 'var(--text-muted)' }}>
            {mode === 'audio' && 'Record audio first'}
            {mode === 'text' && 'Write at least a sentence'}
            {mode === 'upload' && 'Select a file to upload'}
          </p>
        )}
      </div>
    </div>
  );
}
