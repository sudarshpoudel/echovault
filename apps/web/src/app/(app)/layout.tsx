/**
 * Authenticated app shell layout
 * Wraps all authenticated pages with nav sidebar
 */
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Archive, Users, Settings, Mic } from 'lucide-react';

const navItems = [
  { href: '/dashboard', icon: Home, label: 'Home' },
  { href: '/vault', icon: Archive, label: 'My Vault' },
  { href: '/family', icon: Users, label: 'Family' },
  { href: '/record', icon: Mic, label: 'Record' },
  { href: '/settings', icon: Settings, label: 'Settings' },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--background)' }}>

      {/* Sidebar */}
      <aside
        className="hidden md:flex flex-col w-64 border-r py-6 px-4 gap-1"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-3 mb-8">
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            EV
          </div>
          <span className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>EchoVault</span>
        </div>

        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all"
              style={{
                background: isActive ? 'rgba(201,168,76,0.12)' : 'transparent',
                color: isActive ? 'var(--accent-gold)' : 'var(--text-muted)',
              }}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          );
        })}

        {/* Record CTA */}
        <div className="mt-auto">
          <Link
            href="/record"
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-medium transition-all"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Mic size={16} />
            New Memory
          </Link>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {children}
      </main>

    </div>
  );
}
