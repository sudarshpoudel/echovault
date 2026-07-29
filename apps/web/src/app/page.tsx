import Link from 'next/link';
import { Mic, Image, Globe, Lock, Users, Clock } from 'lucide-react';

const features = [
  {
    icon: Mic,
    title: 'Record & Preserve Voices',
    description:
      'Capture stories as they are spoken. Record audio memories directly in the app — your grandmother\'s voice narrating her childhood, your father\'s laughter, preserved exactly as it was.',
  },
  {
    icon: Image,
    title: 'Photos, Videos & Context',
    description:
      'Attach photos, videos, and documents to each memory. Every moment gets its full texture — the face, the place, the time.',
  },
  {
    icon: Globe,
    title: 'AI Narration in 20+ Languages',
    description:
      'An AI narrator reads your family stories aloud in Nepali, Hindi, Spanish, Japanese, and 17+ more languages. Hear your history in your mother tongue.',
  },
  {
    icon: Lock,
    title: 'Zero-Knowledge Privacy',
    description:
      'Your memories are encrypted before they leave your device. We mathematically cannot read them. Not us. Not anyone. Only you hold the key.',
  },
  {
    icon: Users,
    title: 'Family Vaults',
    description:
      'Create shared vaults for Mom, Dad, or your whole family together. Merge timelines or keep them separate. Your family\'s story, your way.',
  },
  {
    icon: Clock,
    title: 'Time-Locked Memories',
    description:
      'Seal a memory for 10, 20, or 50 years. Let future generations discover what you left behind — a letter to your grandchildren, a story for the ages.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>

      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b" style={{ borderColor: 'var(--border)', background: 'rgba(13,13,13,0.95)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
              EV
            </div>
            <span className="text-xl font-semibold tracking-tight" style={{ color: 'var(--foreground)' }}>
              EchoVault
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm px-4 py-2 rounded-lg transition-colors"
              style={{ color: 'var(--text-muted)' }}
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="text-sm px-5 py-2 rounded-lg font-medium transition-all"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-40 pb-32 px-6 text-center max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs mb-8 border" style={{ borderColor: 'var(--border-warm)', color: 'var(--accent-gold)', background: 'rgba(201,168,76,0.08)' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--accent-gold)' }} />
          Privacy-first · Zero-knowledge · Built for families
        </div>
        <h1 className="text-5xl md:text-7xl font-bold leading-tight mb-8" style={{ color: 'var(--foreground)' }}>
          Where Memories<br />
          <span style={{ color: 'var(--accent-gold)' }}>Live Forever</span>
        </h1>
        <p className="text-lg md:text-xl max-w-2xl mx-auto mb-12 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Record your parents&apos; stories. Preserve their voices. Let your grandchildren hear them in their own language — 50 years from now.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-semibold transition-all hover:scale-105"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            Start Preserving Memories
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-medium border transition-colors"
            style={{ borderColor: 'var(--border-warm)', color: 'var(--text-muted)' }}
          >
            See How It Works
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4" style={{ color: 'var(--foreground)' }}>
              Everything a memory deserves
            </h2>
            <p className="text-lg max-w-xl mx-auto" style={{ color: 'var(--text-muted)' }}>
              Not just a photo album. A living archive of who your family truly was.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="memory-glow p-6 rounded-2xl border transition-all"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: 'rgba(201,168,76,0.12)' }}>
                  <feature.icon size={20} style={{ color: 'var(--accent-gold)' }} />
                </div>
                <h3 className="text-base font-semibold mb-2" style={{ color: 'var(--foreground)' }}>
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonial/Quote */}
      <section className="py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <blockquote className="text-2xl md:text-3xl font-medium leading-relaxed mb-6" style={{ color: 'var(--foreground)' }}>
            &ldquo;I wish I had recorded my father&apos;s stories before he passed. His voice, his laugh, the way he told them — gone. I don&apos;t want that for anyone else.&rdquo;
          </blockquote>
          <cite className="text-sm not-italic" style={{ color: 'var(--text-muted)' }}>
            — The reason EchoVault exists
          </cite>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6">
        <div className="max-w-2xl mx-auto text-center p-12 rounded-3xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border-warm)' }}>
          <h2 className="text-3xl font-bold mb-4" style={{ color: 'var(--foreground)' }}>
            Start before it&apos;s too late
          </h2>
          <p className="text-base mb-8" style={{ color: 'var(--text-muted)' }}>
            Record one story today. It takes five minutes. In 30 years, it will be priceless.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-base font-semibold transition-all hover:scale-105"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            Create Your Free Vault
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-10 px-6" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
              EV
            </div>
            <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>EchoVault</span>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            &copy; 2025 EchoVault. Your memories, encrypted. Your privacy, guaranteed.
          </p>
          <div className="flex gap-6 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/security" className="hover:text-white transition-colors">Security</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Contact</Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
