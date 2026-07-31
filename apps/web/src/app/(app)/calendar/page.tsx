/**
 * T21 — Cultural Calendar
 * Shows upcoming cultural and personal anniversaries with memory prompts.
 * Culturally aware: includes Nepali, South Asian, East Asian, and global dates.
 */
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Mic, Plus, ChevronRight } from 'lucide-react';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
}

interface MemoryListResponse {
  success: boolean;
  data: { items: Memory[] };
}

interface CulturalDate {
  name: string;
  emoji: string;
  monthDay: string; // MM-DD (approximate or fixed Gregorian)
  culture: string;
  prompt: string;
}

// Cultural and personal significant dates — major global + Nepali calendar events
// Dates shown in approximate Gregorian. Lunar festival dates vary yearly.
const CULTURAL_DATES: CulturalDate[] = [
  { name: "Dashain", emoji: "🪔", monthDay: "10-12", culture: "Nepali", prompt: "What is your favourite memory of Dashain as a child?" },
  { name: "Tihar / Deepawali", emoji: "✨", monthDay: "10-28", culture: "Nepali", prompt: "Tell me about the most memorable Tihar your family celebrated." },
  { name: "Teej", emoji: "💃", monthDay: "09-05", culture: "Nepali", prompt: "What do you remember about Teej celebrations in your family?" },
  { name: "Holi", emoji: "🎨", monthDay: "03-25", culture: "South Asian", prompt: "Describe a Holi celebration from your childhood — the colours, the people, the joy." },
  { name: "Diwali", emoji: "🪔", monthDay: "11-01", culture: "South Asian", prompt: "What did Diwali mean to your family? Share a memory of light." },
  { name: "Eid al-Fitr", emoji: "🌙", monthDay: "04-10", culture: "Islamic", prompt: "What is your most treasured Eid memory — the food, the prayers, the people?" },
  { name: "Lunar New Year", emoji: "🧧", monthDay: "01-29", culture: "East Asian", prompt: "What traditions did your family keep for the New Year?" },
  { name: "Dussehra", emoji: "🏹", monthDay: "10-12", culture: "South Asian", prompt: "Share a memory of Dussehra — the burning of Ravana, the processions, the family." },
  { name: "Christmas", emoji: "🎄", monthDay: "12-25", culture: "Global", prompt: "Tell me about a Christmas or holiday season that stays in your memory." },
  { name: "New Year's Day", emoji: "🎉", monthDay: "01-01", culture: "Global", prompt: "Where were you at the turn of the millennium or a notable new year?" },
  { name: "Mother's Day", emoji: "💐", monthDay: "05-11", culture: "Global", prompt: "Tell me what your mother taught you — in her words or in her actions." },
  { name: "Father's Day", emoji: "👔", monthDay: "06-15", culture: "Global", prompt: "What would you most want to remember about your father?" },
  { name: "Independence Day (Nepal)", emoji: "🇳🇵", monthDay: "09-18", culture: "Nepali", prompt: "What does Nepal mean to you? What do you miss about home?" },
  { name: "Chhath Puja", emoji: "🌅", monthDay: "11-07", culture: "South Asian", prompt: "Tell me about standing at the river for Chhath — the sunrise, the rituals, the family." },
  { name: "Buddha Jayanti", emoji: "☸️", monthDay: "05-23", culture: "Buddhist", prompt: "What does peace mean to your family? Share a moment of stillness." },
  { name: "Ugadi / New Year", emoji: "🌱", monthDay: "03-29", culture: "South Asian", prompt: "What did new beginnings look like in your family?" },
  { name: "Onam", emoji: "🌸", monthDay: "09-05", culture: "South Asian", prompt: "Tell me about a feast your family shared — the people, the food, the warmth." },
  { name: "Nowruz", emoji: "🌷", monthDay: "03-21", culture: "Persian/Central Asian", prompt: "Describe a Nowruz celebration from your childhood." },
  { name: "Vesak", emoji: "🪷", monthDay: "05-23", culture: "Buddhist", prompt: "What teachings or stories were passed down in your family?" },
  { name: "Dol Jatra", emoji: "🎭", monthDay: "03-15", culture: "Nepali", prompt: "Describe a festival day in your neighbourhood — the costumes, the music, the crowds." },
];

function getDaysUntil(monthDay: string): number {
  const [month, day] = monthDay.split('-').map(Number);
  const now = new Date();
  const target = new Date(now.getFullYear(), month - 1, day);
  if (target < now) target.setFullYear(now.getFullYear() + 1);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function getMonthName(monthDay: string): string {
  const [month, day] = monthDay.split('-').map(Number);
  return new Date(2024, month - 1, day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

export default function CulturalCalendarPage() {
  const router = useRouter();
  const [memories, setMemories] = useState<Memory[]>([]);

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vaultId}&pageSize=50`)
      .then((r) => setMemories(r.data.items))
      .catch(() => {});
  }, [router]);

  // Sort by days until the event
  const sortedDates = useMemo(
    () => [...CULTURAL_DATES].sort((a, b) => getDaysUntil(a.monthDay) - getDaysUntil(b.monthDay)),
    []
  );

  // Check if a memory exists near a cultural date (within 30 days)
  function hasMemoryNear(monthDay: string): boolean {
    const [month, day] = monthDay.split('-').map(Number);
    return memories.some((m) => {
      const d = new Date(m.memorizedAt);
      return Math.abs(d.getMonth() + 1 - month) <= 1 && Math.abs(d.getDate() - day) <= 30;
    });
  }

  const upcoming = sortedDates.slice(0, 6);
  const rest = sortedDates.slice(6);

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Calendar size={18} style={{ color: 'var(--accent-gold)' }} />
          <h1 className="text-3xl font-bold" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Cultural Calendar
          </h1>
        </div>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Memories surface on the days they matter most — culturally aware for families around the world.
        </p>
      </div>

      {/* Upcoming — next 6 events */}
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>Coming Up</p>
        <div className="flex flex-col gap-3">
          {upcoming.map((event) => {
            const days = getDaysUntil(event.monthDay);
            const hasMemory = hasMemoryNear(event.monthDay);
            const isToday = days === 0;
            return (
              <div
                key={event.name}
                className="p-5 rounded-2xl border transition-all"
                style={{
                  background: isToday ? 'rgba(201,168,76,0.06)' : 'var(--surface)',
                  borderColor: isToday ? 'var(--border-warm)' : 'var(--border)',
                }}
              >
                <div className="flex items-start gap-4">
                  <div className="text-3xl flex-shrink-0 mt-0.5">{event.emoji}</div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{event.name}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
                        {event.culture}
                      </span>
                      {hasMemory && <span className="text-xs" style={{ color: '#4caf72' }}>✓ Memory recorded</span>}
                    </div>
                    <p className="text-xs mb-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {event.prompt}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {isToday ? '🎉 Today' : `In ${days} day${days !== 1 ? 's' : ''} · ${getMonthName(event.monthDay)}`}
                      </span>
                      <Link
                        href={`/record?title=${encodeURIComponent(event.name + ' memory')}`}
                        className="flex items-center gap-1 text-xs"
                        style={{ color: 'var(--accent-gold)' }}
                      >
                        <Mic size={11} /> Record this
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* All cultural dates */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>
          All Cultural Dates ({rest.length} more)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rest.map((event) => {
            const days = getDaysUntil(event.monthDay);
            const hasMemory = hasMemoryNear(event.monthDay);
            return (
              <Link
                key={event.name}
                href={`/record?title=${encodeURIComponent(event.name + ' memory')}`}
                className="flex items-center gap-3 p-4 rounded-2xl border transition-all memory-glow"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <span className="text-xl">{event.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--foreground)' }}>{event.name}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{getMonthName(event.monthDay)} · {days}d</p>
                </div>
                {hasMemory
                  ? <span className="text-xs" style={{ color: '#4caf72' }}>✓</span>
                  : <Plus size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
                <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
