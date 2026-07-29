/**
 * Dashboard — the home view after login.
 * Shows recent memories, family vault summary, and quick record button.
 */

import { Clock, Mic, Image, ArrowRight } from 'lucide-react';
import Link from 'next/link';

// Placeholder data (will be replaced with API calls)
const recentMemories = [
  {
    id: '1',
    title: 'Dad talking about his first job in Kathmandu',
    person: 'Dad',
    year: '1987',
    location: 'Kathmandu, Nepal',
    type: 'audio',
    duration: '4m 32s',
    hasPhoto: true,
  },
  {
    id: '2',
    title: "Mom's story about the 1990 revolution",
    person: 'Mom',
    year: '1990',
    location: 'Bhaktapur, Nepal',
    type: 'audio',
    duration: '12m 18s',
    hasPhoto: false,
  },
  {
    id: '3',
    title: 'Family trip to Pokhara',
    person: 'Family',
    year: '2003',
    location: 'Pokhara, Nepal',
    type: 'photo',
    hasPhoto: true,
  },
];

export default function DashboardPage() {
  return (
    <div className="p-6 md:p-10 max-w-4xl">

      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
          Good evening, Darsan
        </h1>
        <p className="text-base" style={{ color: 'var(--text-muted)' }}>
          3 memories waiting to be narrated · 1 family vault
        </p>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        <Link
          href="/record"
          className="flex items-center gap-4 p-5 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <Mic size={20} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Record Memory</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Capture a story now</p>
          </div>
        </Link>

        <Link
          href="/vault/upload"
          className="flex items-center gap-4 p-5 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <Image size={20} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Upload Photos</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Add to a memory</p>
          </div>
        </Link>

        <Link
          href="/vault/timeline"
          className="flex items-center gap-4 p-5 rounded-2xl border transition-all memory-glow"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.12)' }}>
            <Clock size={20} style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>Timeline</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Browse all memories</p>
          </div>
        </Link>
      </div>

      {/* Recent memories */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
            Recent Memories
          </h2>
          <Link
            href="/vault/timeline"
            className="flex items-center gap-1 text-sm transition-colors"
            style={{ color: 'var(--accent-gold)' }}
          >
            View all <ArrowRight size={14} />
          </Link>
        </div>

        <div className="flex flex-col gap-3">
          {recentMemories.map((memory) => (
            <Link
              key={memory.id}
              href={`/vault/memory/${memory.id}`}
              className="flex items-start gap-4 p-5 rounded-2xl border transition-all memory-glow"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {/* Year badge */}
              <div className="flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center border text-xs font-bold" style={{ borderColor: 'var(--border-warm)', color: 'var(--accent-gold)', background: 'rgba(201,168,76,0.06)' }}>
                {memory.year}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium mb-1 truncate" style={{ color: 'var(--foreground)' }}>
                  {memory.title}
                </p>
                <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>{memory.person}</span>
                  <span>·</span>
                  <span>{memory.location}</span>
                  {memory.duration && (
                    <>
                      <span>·</span>
                      <span>{memory.duration}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex-shrink-0 flex items-center gap-2">
                {memory.type === 'audio' && (
                  <Mic size={14} style={{ color: 'var(--text-muted)' }} />
                )}
                {memory.hasPhoto && (
                  <Image size={14} style={{ color: 'var(--text-muted)' }} />
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>

    </div>
  );
}
