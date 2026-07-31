/**
 * T15 — Memory Albums / Groups
 * Groups memories by the person name extracted from titles.
 * Auto-generates a virtual album per person; supports manual album creation (V1 real DB).
 */
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mic, Users, Plus, ChevronRight, Folder } from 'lucide-react';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  status: string;
  hasAudio: boolean;
}

interface MemoryListResponse {
  success: boolean;
  data: { items: Memory[]; total: number; hasNextPage: boolean };
}

interface Album {
  name: string;
  emoji: string;
  memories: Memory[];
  latestYear: number;
}

/** Extract person tokens from a memory title heuristically */
function extractPersons(title: string): string[] {
  // Patterns: "Dad's Memory", "Mom and Dad", "Grandma's story"
  const persons: string[] = [];
  const patterns = [
    /\b(dad|mom|mother|father|grandma|grandpa|grandmother|grandfather|uncle|aunt|sister|brother)\b/gi,
    /\b([A-Z][a-z]+'s)\s+(memory|story|moment|tale)/g,
  ];
  for (const pat of patterns) {
    const m = title.match(pat);
    if (m) persons.push(...m.map((s) => s.replace(/'s.*$/i, '').trim()));
  }
  return [...new Set(persons.map((p) => p.toLowerCase()))];
}

const PERSON_EMOJIS: Record<string, string> = {
  dad: '👨', father: '👨', mom: '👩', mother: '👩',
  grandma: '👵', grandmother: '👵', grandpa: '👴', grandfather: '👴',
  uncle: '🧔', aunt: '👩', sister: '👧', brother: '👦',
};

export default function AlbumsPage() {
  const router = useRouter();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vaultId}&pageSize=50`)
      .then((r) => { setMemories(r.data.items); setLoading(false); })
      .catch((e) => { setError(e instanceof Error ? e.message : 'Failed to load'); setLoading(false); });
  }, [router]);

  const albums = useMemo<Album[]>(() => {
    const map = new Map<string, Memory[]>();

    for (const m of memories) {
      const persons = extractPersons(m.encryptedTitle);
      if (persons.length === 0) {
        // put into "All Memories" album
        if (!map.has('__all__')) map.set('__all__', []);
        map.get('__all__')!.push(m);
      } else {
        for (const p of persons) {
          if (!map.has(p)) map.set(p, []);
          map.get(p)!.push(m);
        }
      }
    }

    return Array.from(map.entries())
      .map(([name, mems]) => ({
        name: name === '__all__' ? 'All Memories' : name.charAt(0).toUpperCase() + name.slice(1),
        emoji: PERSON_EMOJIS[name.toLowerCase()] ?? (name === '__all__' ? '📁' : '👤'),
        memories: mems,
        latestYear: Math.max(...mems.map((m) => new Date(m.memorizedAt).getFullYear())),
      }))
      .sort((a, b) => b.memories.length - a.memories.length);
  }, [memories]);

  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        Loading albums…
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
              Albums
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Memories grouped by person — auto-generated from your vault.
            </p>
          </div>
          <button
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm border transition-colors"
            style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
            title="Custom albums — coming in V1"
          >
            <Plus size={14} /> New Album
            <span className="text-xs ml-1 px-1.5 py-0.5 rounded" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>V1</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl text-sm" style={{ background: 'rgba(232,80,48,0.08)', color: '#e85030' }}>
          ⚠️ {error}
        </div>
      )}

      {albums.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="text-4xl mb-4">📂</div>
          <p className="text-base font-medium mb-2" style={{ color: 'var(--foreground)' }}>No albums yet</p>
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
            Add memories and mention family members (e.g. &quot;Dad&apos;s story&quot;) — albums appear automatically.
          </p>
          <Link href="/record" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            <Plus size={15} /> Record First Memory
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {albums.map((album) => (
            <Link
              key={album.name}
              href={`/vault/person/${encodeURIComponent(album.name.toLowerCase())}`}
              className="flex items-center gap-4 p-5 rounded-2xl border transition-all memory-glow"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 text-2xl"
                style={{ background: 'rgba(201,168,76,0.1)' }}>
                {album.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-semibold truncate" style={{ color: 'var(--foreground)' }}>{album.name}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {album.memories.length} memor{album.memories.length === 1 ? 'y' : 'ies'}
                  {album.memories.some((m) => m.hasAudio) && ' · 🎙 audio'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{album.latestYear}</span>
                <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Summary */}
      {albums.length > 0 && (
        <div className="mt-6 flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <Folder size={12} />
          <span>{albums.length} album{albums.length !== 1 ? 's' : ''}</span>
          <span>·</span>
          <Users size={12} />
          <span>{memories.length} total memories</span>
          <span>·</span>
          <Mic size={12} />
          <span>{memories.filter((m) => m.hasAudio).length} with audio</span>
        </div>
      )}
    </div>
  );
}
