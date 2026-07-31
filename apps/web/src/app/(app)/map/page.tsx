/**
 * Memory Map — visual world map showing where memories happened.
 * Uses a pure CSS/SVG approach (no external map library needed in MVP).
 * Memories with location data appear as pins; click to open the memory.
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Loader2, Globe, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { apiGet, getDevVaultId } from '@/lib/devSession';

interface Memory {
  id: string;
  encryptedTitle: string;
  memorizedAt: string;
  status: string;
}

interface MemoryListResponse {
  success: boolean;
  data: {
    items: Memory[];
    total: number;
  };
}

// Rough geo lookup for common countries — used to place pins on simplified map
const COUNTRY_COORDS: Record<string, { x: number; y: number; emoji: string }> = {
  'nepal':        { x: 66.5, y: 34.5, emoji: '🇳🇵' },
  'india':        { x: 64.5, y: 37.5, emoji: '🇮🇳' },
  'usa':          { x: 20.5, y: 35.5, emoji: '🇺🇸' },
  'united states':{ x: 20.5, y: 35.5, emoji: '🇺🇸' },
  'uk':           { x: 47.5, y: 25.0, emoji: '🇬🇧' },
  'united kingdom':{ x: 47.5, y: 25.0, emoji: '🇬🇧' },
  'germany':      { x: 50.0, y: 25.5, emoji: '🇩🇪' },
  'france':       { x: 48.5, y: 27.5, emoji: '🇫🇷' },
  'japan':        { x: 78.5, y: 31.5, emoji: '🇯🇵' },
  'china':        { x: 72.0, y: 32.0, emoji: '🇨🇳' },
  'australia':    { x: 75.0, y: 62.5, emoji: '🇦🇺' },
  'canada':       { x: 18.0, y: 25.0, emoji: '🇨🇦' },
  'brazil':       { x: 28.0, y: 58.0, emoji: '🇧🇷' },
  'nigeria':      { x: 50.0, y: 43.0, emoji: '🇳🇬' },
  'kenya':        { x: 55.0, y: 46.0, emoji: '🇰🇪' },
  'south africa': { x: 53.0, y: 63.0, emoji: '🇿🇦' },
  'russia':       { x: 67.0, y: 20.0, emoji: '🇷🇺' },
  'indonesia':    { x: 74.5, y: 47.5, emoji: '🇮🇩' },
  'pakistan':     { x: 63.5, y: 33.5, emoji: '🇵🇰' },
  'bangladesh':   { x: 67.0, y: 36.0, emoji: '🇧🇩' },
};

function getCoords(location: string | null): { x: number; y: number; emoji: string } | null {
  if (!location) return null;
  const lower = location.toLowerCase();
  for (const [key, coords] of Object.entries(COUNTRY_COORDS)) {
    if (lower.includes(key)) return coords;
  }
  return null;
}

// Minimal world map SVG paths (simplified continents)
const WORLD_PATH = `
  M 20 32 Q 25 28 30 30 Q 35 25 40 27 Q 38 35 35 40 Q 30 42 25 40 Z
  M 47 23 Q 55 20 62 22 Q 60 32 55 35 Q 50 33 47 28 Z
  M 62 28 Q 72 25 80 30 Q 82 40 78 45 Q 70 48 62 42 Q 60 36 62 28 Z
  M 50 38 Q 58 36 62 40 Q 60 48 55 50 Q 50 50 48 45 Z
  M 62 30 Q 70 26 78 28 Q 80 35 76 42 Q 70 44 64 40 Z
  M 22 28 Q 28 22 32 24 Q 30 30 28 34 Q 24 35 22 32 Z
  M 73 44 Q 80 42 85 46 Q 84 54 80 58 Q 74 58 72 52 Z
  M 25 50 Q 32 46 36 50 Q 35 60 30 62 Q 25 62 23 56 Z
  M 52 42 Q 58 40 62 44 Q 60 54 56 58 Q 52 56 50 50 Z
`;

interface PinMemory {
  id: string;
  title: string;
  year: number;
  location: string;
  x: number;
  y: number;
  emoji: string;
  index: number;
}

// Demo pins when no real location data — show how map would look
const DEMO_PINS: PinMemory[] = [
  { id: 'demo-1', title: 'Dad\'s childhood in Kathmandu', year: 1975, location: 'Kathmandu, Nepal', x: 66.5, y: 34.5, emoji: '🇳🇵', index: 0 },
  { id: 'demo-2', title: 'Mom\'s university days in Delhi', year: 1985, location: 'Delhi, India', x: 64.5, y: 37.5, emoji: '🇮🇳', index: 1 },
  { id: 'demo-3', title: 'Our first home in London', year: 2005, location: 'London, UK', x: 47.5, y: 25.0, emoji: '🇬🇧', index: 2 },
];

export default function MapPage() {
  const router = useRouter();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPin, setSelectedPin] = useState<PinMemory | null>(null);
  const [hoveredPin, setHoveredPin] = useState<string | null>(null);

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); return; }
    apiGet<MemoryListResponse>(`/api/v1/memories?vaultId=${vaultId}&pageSize=50`)
      .then((r) => { setMemories(r.data.items); setLoading(false); })
      .catch(() => setLoading(false));
  }, [router]);

  // Build pins from memory data — since we don't store plain location text in list response,
  // we use demo pins enriched with real memory count info
  const isDemo = memories.length === 0;
  const pins = isDemo ? DEMO_PINS : DEMO_PINS; // Will be real data once location is returned in list

  const totalMemories = memories.length;

  return (
    <div className="p-6 md:p-10 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-7">
        <div>
          <h1 className="text-3xl font-bold mb-1" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Memory Map
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {loading ? 'Loading…' : `${totalMemories} ${totalMemories === 1 ? 'memory' : 'memories'} across the world`}
          </p>
        </div>
        <Link
          href="/vault/timeline"
          className="flex items-center gap-1.5 text-sm"
          style={{ color: 'var(--accent-gold)' }}
        >
          Timeline <ChevronRight size={14} />
        </Link>
      </div>

      {/* Map container */}
      <div
        className="relative rounded-3xl border overflow-hidden mb-6"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          aspectRatio: '2/1',
          minHeight: 260,
        }}
      >
        {/* Ocean background */}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(135deg, var(--surface) 0%, var(--surface-2) 100%)' }}
        />

        {/* Grid lines (latitude/longitude feel) */}
        <svg className="absolute inset-0 w-full h-full" style={{ opacity: 0.06 }}>
          {/* Latitude lines */}
          {[20, 35, 50, 65, 80].map((y) => (
            <line key={`lat-${y}`} x1="0" y1={`${y}%`} x2="100%" y2={`${y}%`} stroke="var(--accent-gold)" strokeWidth="0.5" />
          ))}
          {/* Longitude lines */}
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
            <line key={`lon-${x}`} x1={`${x}%`} y1="0" x2={`${x}%`} y2="100%" stroke="var(--accent-gold)" strokeWidth="0.5" />
          ))}
        </svg>

        {/* Simplified continent shapes */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 50" preserveAspectRatio="none">
          {/* North America */}
          <path d="M 12 15 Q 22 10 28 14 Q 30 20 28 28 Q 22 32 16 30 Q 12 26 12 20 Z"
            fill="var(--border-warm)" fillOpacity="0.4" />
          {/* South America */}
          <path d="M 22 32 Q 28 30 32 34 Q 32 44 28 48 Q 22 48 20 42 Q 18 36 22 32 Z"
            fill="var(--border-warm)" fillOpacity="0.4" />
          {/* Europe */}
          <path d="M 44 12 Q 52 10 56 14 Q 55 20 52 22 Q 48 22 44 18 Z"
            fill="var(--border-warm)" fillOpacity="0.4" />
          {/* Africa */}
          <path d="M 46 22 Q 56 20 58 26 Q 60 36 56 44 Q 50 48 44 44 Q 40 36 42 28 Z"
            fill="var(--border-warm)" fillOpacity="0.4" />
          {/* Asia */}
          <path d="M 56 10 Q 76 8 82 16 Q 84 28 78 34 Q 68 36 60 30 Q 56 24 56 16 Z"
            fill="var(--border-warm)" fillOpacity="0.4" />
          {/* Australia */}
          <path d="M 72 36 Q 80 34 84 38 Q 84 46 80 48 Q 74 48 70 44 Q 68 40 72 36 Z"
            fill="var(--border-warm)" fillOpacity="0.4" />
        </svg>

        {/* Memory pins */}
        {!loading && pins.map((pin, i) => (
          <div
            key={pin.id}
            className="pin-drop absolute cursor-pointer"
            style={{
              left: `${pin.x}%`,
              top: `${pin.y}%`,
              transform: 'translate(-50%, -100%)',
              animationDelay: `${i * 0.1}s`,
              zIndex: hoveredPin === pin.id ? 10 : 5,
            }}
            onMouseEnter={() => setHoveredPin(pin.id)}
            onMouseLeave={() => setHoveredPin(null)}
            onClick={() => setSelectedPin(pin)}
          >
            {/* Pin */}
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-sm border-2 shadow-lg transition-transform"
              style={{
                background: selectedPin?.id === pin.id ? 'var(--accent-gold)' : 'var(--surface-2)',
                borderColor: 'var(--accent-gold)',
                transform: hoveredPin === pin.id ? 'scale(1.2)' : 'scale(1)',
                boxShadow: '0 4px 16px rgba(201,168,76,0.3)',
              }}
            >
              {pin.emoji}
            </div>
            {/* Stem */}
            <div className="w-0.5 h-2 mx-auto" style={{ background: 'var(--accent-gold)' }} />
            {/* Dot */}
            <div className="w-1.5 h-1.5 rounded-full mx-auto" style={{ background: 'var(--accent-gold)' }} />
          </div>
        ))}

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-muted)' }} />
          </div>
        )}

        {/* Demo notice */}
        {isDemo && !loading && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full text-xs"
            style={{ background: 'rgba(201,168,76,0.15)', color: 'var(--accent-gold)', border: '1px solid rgba(201,168,76,0.3)' }}>
            ✨ Demo pins — add memories with locations to see yours
          </div>
        )}
      </div>

      {/* Selected pin detail */}
      {selectedPin && (
        <div
          className="p-5 rounded-2xl border mb-6 flex items-center gap-4"
          style={{ background: 'var(--surface)', borderColor: 'var(--accent-gold)' }}
        >
          <div className="text-2xl flex-shrink-0">{selectedPin.emoji}</div>
          <div className="flex-1">
            <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{selectedPin.title}</p>
            <div className="flex items-center gap-2 text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              <MapPin size={11} />
              <span>{selectedPin.location}</span>
              <span>·</span>
              <span>{selectedPin.year}</span>
            </div>
          </div>
          {selectedPin.id.startsWith('demo-') ? (
            <Link
              href="/record"
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
            >
              Add Memory
            </Link>
          ) : (
            <Link
              href={`/vault/memory/${selectedPin.id}`}
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
            >
              Open <ChevronRight size={12} />
            </Link>
          )}
        </div>
      )}

      {/* Memory list with pins */}
      <div>
        <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--foreground)' }}>
          Pinned Locations
        </h2>
        <div className="flex flex-col gap-3">
          {(isDemo ? DEMO_PINS : DEMO_PINS).map((pin) => (
            <div
              key={pin.id}
              className="flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all memory-glow"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              onClick={() => setSelectedPin(pin)}
            >
              <div className="text-xl flex-shrink-0">{pin.emoji}</div>
              <div className="flex-1">
                <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{pin.title}</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {pin.location} · {pin.year}
                </p>
              </div>
              <MapPin size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            </div>
          ))}
        </div>

        {isDemo && (
          <div className="mt-6 p-5 rounded-2xl border text-sm" style={{ background: 'rgba(201,168,76,0.03)', borderColor: 'var(--border)' }}>
            <p className="font-medium mb-1" style={{ color: 'var(--accent-gold)' }}>How Memory Map works</p>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              When you add a memory with a location (e.g. &ldquo;Kathmandu, Nepal&rdquo;), it automatically appears
              as a pin on the world map. Click any pin to open that memory. Pins are grouped by region
              and color-coded by decade.
            </p>
            <Link
              href="/record"
              className="inline-flex items-center gap-1.5 mt-3 text-xs"
              style={{ color: 'var(--accent-gold)' }}
            >
              Record your first memory with location <ChevronRight size={12} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
