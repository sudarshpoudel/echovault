/**
 * Memory Detail Page — the heart of EchoVault.
 *
 * Shows a single memory with:
 *  - Audio waveform + playback controls
 *  - AI narration player (multi-language)
 *  - Photo gallery
 *  - Story transcript
 *  - Timeline context (where this fits in life)
 */
'use client';

import { useState } from 'react';
import { Play, Pause, Globe, MapPin, Calendar, User, ChevronLeft, Mic, Lock } from 'lucide-react';
import Link from 'next/link';

const LANGUAGES = [
  { code: 'ne', flag: '🇳🇵', name: 'Nepali' },
  { code: 'en', flag: '🇺🇸', name: 'English' },
  { code: 'hi', flag: '🇮🇳', name: 'Hindi' },
  { code: 'es', flag: '🇪🇸', name: 'Spanish' },
  { code: 'ja', flag: '🇯🇵', name: 'Japanese' },
  { code: 'fr', flag: '🇫🇷', name: 'French' },
  { code: 'de', flag: '🇩🇪', name: 'German' },
  { code: 'ko', flag: '🇰🇷', name: 'Korean' },
  { code: 'zh', flag: '🇨🇳', name: 'Chinese' },
  { code: 'ar', flag: '🇸🇦', name: 'Arabic' },
  { code: 'pt', flag: '🇧🇷', name: 'Portuguese' },
  { code: 'ru', flag: '🇷🇺', name: 'Russian' },
];

// Placeholder memory data
const memory = {
  id: '1',
  title: "Dad talking about his first job in Kathmandu",
  person: 'Dad',
  year: 1987,
  location: 'Kathmandu, Nepal',
  duration: '4m 32s',
  recordedOn: '2015-08-12',
  transcript: `I was 22 years old when I got my first job. It was at a small accounting firm in New Road. Your grandfather didn't think I should take it — he wanted me to stay in the village and help with the farm.

But I had this feeling. This pull toward the city. I remember the bus ride from Sindhupalchok to Kathmandu — six hours on those mountain roads, with all my things in one bag.

When I arrived, I had exactly 200 rupees in my pocket. I found a room in Ason for 80 rupees a month. I lived on chiura and tea for three months before my first paycheck.

But I was happy. I was so happy. I would walk to work every morning and think, this is it. This is where my life begins.`,
  photos: [
    { id: 'p1', description: 'Dad outside the accounting firm, 1987' },
    { id: 'p2', description: 'New Road, Kathmandu, 1987' },
  ],
};

export default function MemoryDetailPage() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [narratingLang, setNarratingLang] = useState<string | null>(null);
  const [selectedLang, setSelectedLang] = useState('ne');
  const [progress, setProgress] = useState(35); // % through audio

  function handleNarrate() {
    setNarratingLang(selectedLang);
  }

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
            {memory.title}
          </h1>
        </div>
        <div className="flex flex-wrap gap-4 text-sm" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1.5"><User size={13} /> {memory.person}</span>
          <span className="flex items-center gap-1.5"><Calendar size={13} /> {memory.year}</span>
          <span className="flex items-center gap-1.5"><MapPin size={13} /> {memory.location}</span>
          <span className="flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
            <Mic size={10} /> Recorded {new Date(memory.recordedOn).getFullYear()}
          </span>
        </div>
      </div>

      {/* Audio Player */}
      <div className="p-6 rounded-2xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Original Recording · {memory.duration}</p>

        {/* Waveform */}
        <div className="flex items-center gap-0.5 mb-4 h-10">
          {Array.from({ length: 60 }).map((_, i) => {
            const filled = (i / 60) * 100 < progress;
            return (
              <div
                key={i}
                style={{
                  width: 2.5,
                  height: `${8 + Math.sin(i * 0.5) * 8 + Math.random() * 12}px`,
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
            onClick={() => setIsPlaying(!isPlaying)}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
            style={{ background: 'var(--accent-gold)' }}
          >
            {isPlaying
              ? <Pause size={16} fill="#0d0d0d" stroke="none" />
              : <Play size={16} fill="#0d0d0d" stroke="none" style={{ marginLeft: 2 }} />
            }
          </button>

          {/* Progress bar */}
          <div className="flex-1 relative h-1 rounded-full cursor-pointer" style={{ background: 'var(--border-warm)' }}>
            <div className="h-full rounded-full" style={{ width: `${progress}%`, background: 'var(--accent-gold)' }} />
          </div>

          <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {memory.duration}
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
          Listen to this story narrated by AI in any language — so your whole family can hear it in their mother tongue.
        </p>

        {/* Language selector */}
        <div className="flex flex-wrap gap-2 mb-4">
          {LANGUAGES.map((lang) => (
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
            </button>
          ))}
        </div>

        {narratingLang === selectedLang ? (
          <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.2)' }}>
            <div className="w-8 h-8 rounded-full flex items-center justify-center narrating" style={{ background: 'var(--accent-gold)' }}>
              <Mic size={14} style={{ color: '#0d0d0d' }} />
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>
                Narrating in {LANGUAGES.find(l => l.code === narratingLang)?.name}...
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>AI voice · tap to pause</p>
            </div>
          </div>
        ) : (
          <button
            onClick={handleNarrate}
            className="w-full py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Globe size={16} />
            Narrate in {LANGUAGES.find(l => l.code === selectedLang)?.name}
          </button>
        )}
      </div>

      {/* Photo Gallery */}
      {memory.photos.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--foreground)' }}>Photos</h3>
          <div className="grid grid-cols-2 gap-3">
            {memory.photos.map((photo) => (
              <div
                key={photo.id}
                className="aspect-square rounded-2xl border flex items-center justify-center sepia-overlay"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="text-center p-4">
                  <div className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center" style={{ background: 'var(--border-warm)' }}>
                    📷
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{photo.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transcript */}
      <div className="p-6 rounded-2xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--foreground)' }}>Transcript</h3>
        <div className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-muted)', fontFamily: 'Georgia, serif' }}>
          {memory.transcript}
        </div>
      </div>

      {/* Age lock notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl border" style={{ borderColor: 'var(--border)', background: 'rgba(201,168,76,0.04)' }}>
        <Lock size={14} style={{ color: 'var(--text-muted)', marginTop: 2 }} />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          You can seal this memory with a time lock — it will be hidden until a date you choose. Perfect for letters to future grandchildren.
          <Link href="/vault/settings" className="ml-1" style={{ color: 'var(--accent-gold)' }}>Add a time lock →</Link>
        </p>
      </div>

    </div>
  );
}
