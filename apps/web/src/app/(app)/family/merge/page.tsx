/**
 * T22 — Family Merge View
 * Shows a unified timeline combining memories from all vault members.
 * Lets you view: Mom alone, Dad alone, Mom + Dad together, All members.
 * Uses encryptedTitle keywords to attribute memories to people.
 */
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Mic, Clock, Users, User } from 'lucide-react';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  city: string | null;
  country: string | null;
  status: string;
  hasAudio: boolean;
}

interface Member {
  id: string;
  role: string;
  user: { id: string; keycloakId: string };
}

interface MemoryListResponse {
  success: boolean;
  data: { items: Memory[] };
}

interface FamilyResponse {
  success: boolean;
  data: { members: Member[] };
}

// Person aliases — keyed by common name, value is list of keywords to match in title
const PERSON_ALIASES: Record<string, string[]> = {
  Mom: ['mom', 'mother', 'mama', 'amma', 'aama'],
  Dad: ['dad', 'father', 'baba', 'papa', 'buwa'],
  Grandma: ['grandma', 'grandmother', 'nani', 'dadi', 'hajurama'],
  Grandpa: ['grandpa', 'grandfather', 'nana', 'dada', 'hajurbaa'],
};

function attributeMemory(title: string): string[] {
  const lower = title.toLowerCase();
  return Object.entries(PERSON_ALIASES)
    .filter(([, keywords]) => keywords.some((k) => lower.includes(k)))
    .map(([name]) => name);
}

type FilterMode = 'All' | 'Mom' | 'Dad' | 'Mom + Dad' | 'Grandparents';

const FILTER_MODES: FilterMode[] = ['All', 'Mom', 'Dad', 'Mom + Dad', 'Grandparents'];

export default function FamilyMergeViewPage() {
  const router = useRouter();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<FilterMode>('All');

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }

    Promise.all([
      apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vaultId}&pageSize=50`),
      apiGet<FamilyResponse>(`/api/v1/family/members?vaultId=${vaultId}`).catch(() => ({ success: true, data: { members: [] } })),
    ]).then(([memRes, famRes]) => {
      setMemories(memRes.data.items);
      setMemberCount((famRes as FamilyResponse).data.members.length);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [router]);

  const filtered = useMemo(() => {
    if (filterMode === 'All') return memories;
    const keywords: string[] = {
      Mom: PERSON_ALIASES.Mom,
      Dad: PERSON_ALIASES.Dad,
      'Mom + Dad': [...PERSON_ALIASES.Mom, ...PERSON_ALIASES.Dad],
      Grandparents: [...PERSON_ALIASES.Grandma, ...PERSON_ALIASES.Grandpa],
    }[filterMode] ?? [];
    return memories.filter((m) =>
      keywords.some((k) => m.encryptedTitle.toLowerCase().includes(k))
    );
  }, [memories, filterMode]);

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => new Date(a.memorizedAt).getTime() - new Date(b.memorizedAt).getTime()),
    [filtered]
  );

  // Group by decade for display
  const groups: { decade: string; memories: Memory[] }[] = useMemo(() => {
    const map = new Map<number, Memory[]>();
    for (const m of sorted) {
      const decadeStart = Math.floor(new Date(m.memorizedAt).getFullYear() / 10) * 10;
      if (!map.has(decadeStart)) map.set(decadeStart, []);
      map.get(decadeStart)!.push(m);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([d, mems]) => ({ decade: `${d}s`, memories: mems }));
  }, [sorted]);

  if (loading) {
    return (
      <div className="p-10 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        Loading family view…
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Users size={18} style={{ color: 'var(--accent-gold)' }} />
          <h1 className="text-3xl font-bold" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Family View
          </h1>
        </div>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {memberCount > 0 ? `${memberCount} member${memberCount !== 1 ? 's' : ''} · ` : ''}{memories.length} total memories
        </p>
      </div>

      {/* Filter mode tabs */}
      <div className="flex flex-wrap gap-2 mb-8">
        {FILTER_MODES.map((mode) => {
          const count = mode === 'All' ? memories.length : memories.filter((m) => {
            const kws: string[] = {
              Mom: PERSON_ALIASES.Mom,
              Dad: PERSON_ALIASES.Dad,
              'Mom + Dad': [...PERSON_ALIASES.Mom, ...PERSON_ALIASES.Dad],
              Grandparents: [...PERSON_ALIASES.Grandma, ...PERSON_ALIASES.Grandpa],
            }[mode] ?? [];
            return kws.some((k) => m.encryptedTitle.toLowerCase().includes(k));
          }).length;
          return (
            <button
              key={mode}
              onClick={() => setFilterMode(mode)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm border transition-all"
              style={{
                borderColor: filterMode === mode ? 'var(--accent-gold)' : 'var(--border)',
                color: filterMode === mode ? 'var(--accent-gold)' : 'var(--text-muted)',
                background: filterMode === mode ? 'rgba(201,168,76,0.08)' : 'transparent',
                fontWeight: filterMode === mode ? 600 : 400,
              }}
            >
              {mode === 'All' ? <Users size={13} /> : <User size={13} />}
              {mode}
              <span className="text-xs opacity-70">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Timeline */}
      {groups.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="text-4xl mb-3">👨‍👩‍👧</div>
          <p className="text-base font-medium mb-2" style={{ color: 'var(--foreground)' }}>
            No memories match this filter
          </p>
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
            Mention family members in memory titles (e.g. &quot;Dad&apos;s story&quot;) to populate this view.
          </p>
          <Link href="/record" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            + Record a Memory
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <div key={group.decade}>
              {/* Decade header */}
              <div className="flex items-center gap-3 mb-4">
                <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }}>{group.decade}</span>
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{group.memories.length} memor{group.memories.length !== 1 ? 'ies' : 'y'}</span>
              </div>

              {/* Memory cards */}
              <div className="flex flex-col gap-3">
                {group.memories.map((m) => {
                  const persons = attributeMemory(m.encryptedTitle);
                  const year = new Date(m.memorizedAt).getFullYear();
                  return (
                    <Link
                      key={m.id}
                      href={`/vault/memory/${m.id}`}
                      className="flex items-start gap-4 p-4 rounded-2xl border transition-all memory-glow"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-xs font-bold border"
                        style={{ borderColor: 'var(--border-warm)', color: 'var(--accent-gold)', background: 'rgba(201,168,76,0.06)' }}>
                        {year}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate mb-1" style={{ color: 'var(--foreground)' }}>
                          {m.encryptedTitle}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                          {m.city && <span>📍 {m.city}{m.country ? `, ${m.country}` : ''}</span>}
                          {persons.length > 0 && (
                            <span className="flex items-center gap-1">
                              <User size={10} />
                              {persons.join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                      {m.hasAudio
                        ? <Mic size={13} style={{ color: 'var(--accent-gold)', flexShrink: 0, marginTop: 2 }} />
                        : <Clock size={13} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: 2 }} />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Back link */}
      <Link href="/family" className="mt-8 inline-flex items-center gap-1.5 text-sm"
        style={{ color: 'var(--text-muted)' }}>
        <ChevronLeft size={14} /> Back to Family
      </Link>
    </div>
  );
}
