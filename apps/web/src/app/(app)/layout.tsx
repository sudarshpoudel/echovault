/**
 * Authenticated app shell — sidebar (desktop) + bottom nav (mobile)
 */
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Archive, Users, Settings, Mic, BookOpen, Map, FolderHeart, CalendarDays } from 'lucide-react';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { href: '/vault/timeline', icon: BookOpen, label: 'Timeline' },
  { href: '/map', icon: Map, label: 'Map' },
  { href: '/vault/albums', icon: FolderHeart, label: 'Albums' },
  { href: '/calendar', icon: CalendarDays, label: 'Calendar' },
  { href: '/vault', icon: Archive, label: 'Vault' },
  { href: '/family', icon: Users, label: 'Family' },
  { href: '/settings', icon: Settings, label: 'Settings' },
];

function EchoVaultLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* Icon — sound wave glyph */}
      <div
        style={{
          width: size === 'sm' ? 28 : 34,
          height: size === 'sm' ? 28 : 34,
          background: 'var(--accent-gold)',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {/* Three vertical bars — simplified waveform */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <div style={{ width: 2.5, height: 10, background: '#0d0d0d', borderRadius: 2 }} />
          <div style={{ width: 2.5, height: 18, background: '#0d0d0d', borderRadius: 2 }} />
          <div style={{ width: 2.5, height: 10, background: '#0d0d0d', borderRadius: 2 }} />
        </div>
      </div>
      <div>
        <p style={{ color: 'var(--foreground)', fontWeight: 700, fontSize: size === 'sm' ? 13 : 15, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
          EchoVault
        </p>
        {size === 'md' && (
          <p style={{ color: 'var(--text-muted)', fontSize: 10, letterSpacing: '0.08em' }}>
            MEMORY VAULT
          </p>
        )}
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Don't show FAB on the record page itself
  const showFab = pathname !== '/record';

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--background)' }}>

      {/* ── Desktop Sidebar ───────────────────────────────── */}
      <aside
        className="hidden md:flex flex-col w-60 border-r py-6 px-4 gap-1 fixed top-0 left-0 h-full z-40"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        {/* Logo */}
        <Link href="/dashboard" className="px-2 mb-8 block">
          <EchoVaultLogo />
        </Link>

        {/* Nav */}
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all"
              style={{
                background: isActive ? 'rgba(201,168,76,0.12)' : 'transparent',
                color: isActive ? 'var(--accent-gold)' : 'var(--text-muted)',
                fontWeight: isActive ? 500 : 400,
              }}
            >
              <item.icon size={17} />
              {item.label}
            </Link>
          );
        })}

        {/* Record CTA */}
        <div className="mt-auto px-1">
          <Link
            href="/record"
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Mic size={15} />
            Record Memory
          </Link>
        </div>
      </aside>

      {/* ── Main content ──────────────────────────────────── */}
      <main className="flex-1 min-w-0 md:ml-60 pb-24 md:pb-6">
        {children}
      </main>

      {/* ── FAB — Quick Capture (T05) ────────────────────── */}
      {showFab && (
        <Link
          href="/record"
          className="fixed bottom-20 right-5 md:bottom-8 md:right-8 z-40 w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2"
          style={{
            background: 'var(--accent-gold)',
            boxShadow: '0 8px 32px rgba(201,168,76,0.4)',
            // Focus ring color
            // @ts-expect-error - lucide-react icon components accept SVG props not present in its published types
            '--tw-ring-color': 'var(--accent-gold)',
          }}
          aria-label="Record a memory"
          title="Record a memory (quick capture)"
          tabIndex={0}
        >
          <Mic size={22} style={{ color: '#0d0d0d' }} />
        </Link>
      )}

      {/* ── Mobile Bottom Nav ─────────────────────────────── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t flex items-center justify-around px-2 py-2"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)', backdropFilter: 'blur(12px)' }}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all"
              style={{ color: isActive ? 'var(--accent-gold)' : 'var(--text-muted)' }}
            >
              <item.icon size={20} />
              <span style={{ fontSize: 10 }}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

    </div>
  );
}
