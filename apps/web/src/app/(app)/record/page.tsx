/**
 * Record Memory page — capture audio, add context, attach photos.
 * Client component to handle browser MediaRecorder API.
 */
'use client';

import { useState } from 'react';
import { Mic, Square, Upload, MapPin, Calendar, User } from 'lucide-react';

type RecordState = 'idle' | 'recording' | 'recorded' | 'uploading';

const SUPPORTED_LANGUAGES = [
  { code: 'ne', name: 'Nepali — नेपाली' },
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi — हिन्दी' },
  { code: 'es', name: 'Spanish — Español' },
  { code: 'fr', name: 'French — Français' },
  { code: 'de', name: 'German — Deutsch' },
  { code: 'ja', name: 'Japanese — 日本語' },
  { code: 'ko', name: 'Korean — 한국어' },
  { code: 'zh', name: 'Chinese — 中文' },
  { code: 'ar', name: 'Arabic — العربية' },
  { code: 'pt', name: 'Portuguese — Português' },
  { code: 'ru', name: 'Russian — Русский' },
  { code: 'it', name: 'Italian — Italiano' },
  { code: 'tr', name: 'Turkish — Türkçe' },
  { code: 'vi', name: 'Vietnamese — Tiếng Việt' },
  { code: 'th', name: 'Thai — ภาษาไทย' },
  { code: 'bn', name: 'Bengali — বাংলা' },
  { code: 'ur', name: 'Urdu — اردو' },
  { code: 'sw', name: 'Swahili — Kiswahili' },
  { code: 'id', name: 'Indonesian — Bahasa Indonesia' },
];

export default function RecordPage() {
  const [state, setState] = useState<RecordState>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [selectedLang, setSelectedLang] = useState('ne');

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

      {/* Recorder */}
      <div className="p-8 rounded-3xl border mb-6 text-center" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>

        {/* Timer */}
        <div className="text-4xl font-mono mb-6 tabular-nums" style={{ color: state === 'recording' ? 'var(--accent-gold)' : 'var(--text-muted)' }}>
          {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
        </div>

        {/* Waveform placeholder */}
        <div className="flex items-center justify-center gap-0.5 mb-8 h-12">
          {Array.from({ length: 40 }).map((_, i) => (
            <div
              key={i}
              className={state === 'recording' ? 'narrating' : ''}
              style={{
                width: 3,
                height: state === 'recording' ? `${20 + Math.random() * 28}px` : '6px',
                background: state === 'recording' ? 'var(--accent-gold)' : 'var(--border-warm)',
                borderRadius: 2,
                transition: 'height 0.1s ease',
                animationDelay: `${i * 0.04}s`,
              }}
            />
          ))}
        </div>

        {/* Record controls */}
        <div className="flex items-center justify-center gap-4">
          {state === 'idle' && (
            <button
              onClick={() => setState('recording')}
              className="w-20 h-20 rounded-full flex items-center justify-center transition-all hover:scale-105"
              style={{ background: 'var(--accent-gold)' }}
            >
              <Mic size={28} style={{ color: '#0d0d0d' }} />
            </button>
          )}
          {state === 'recording' && (
            <button
              onClick={() => setState('recorded')}
              className="w-20 h-20 rounded-full flex items-center justify-center transition-all hover:scale-105"
              style={{ background: '#e85030' }}
            >
              <Square size={24} fill="#fff" stroke="none" />
            </button>
          )}
          {state === 'recorded' && (
            <div className="flex gap-3">
              <button
                onClick={() => { setState('idle'); setElapsed(0); }}
                className="px-5 py-2.5 rounded-xl text-sm border transition-colors"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
              >
                Re-record
              </button>
              <button
                onClick={() => setState('uploading')}
                className="px-6 py-2.5 rounded-xl text-sm font-medium transition-all"
                style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
              >
                Use This Recording
              </button>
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
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>or upload existing audio</span>
        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
      </div>

      <label className="flex items-center justify-center gap-3 p-5 rounded-2xl border border-dashed cursor-pointer transition-colors mb-8" style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}>
        <Upload size={18} />
        <span className="text-sm">Upload audio or video file</span>
        <input type="file" accept="audio/*,video/*" className="hidden" />
      </label>

      {/* Memory context */}
      <div className="rounded-2xl border p-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h3 className="text-base font-semibold mb-5" style={{ color: 'var(--foreground)' }}>Memory Details</h3>
        
        <div className="flex flex-col gap-4">
          {/* Person */}
          <div className="flex items-center gap-3">
            <User size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Who is telling this story? (e.g. Dad, Grandma)"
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
              className="flex-1 bg-transparent text-sm outline-none border-b pb-2 transition-colors"
              style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Location */}
          <div className="flex items-center gap-3">
            <MapPin size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Where? City, country (or use current location)"
              className="flex-1 bg-transparent text-sm outline-none border-b pb-2 transition-colors"
              style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Narration language */}
          <div className="pt-2">
            <label className="text-xs mb-2 block" style={{ color: 'var(--text-muted)' }}>
              AI Narration Language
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
            <span className="text-xs">Attach photos to this memory</span>
            <input type="file" accept="image/*" multiple className="hidden" />
          </label>
        </div>

        <button
          className="w-full mt-6 py-3.5 rounded-xl text-sm font-semibold transition-all"
          style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
        >
          Save Memory
        </button>
      </div>

    </div>
  );
}
