/**
 * Sign-up page — create your first vault.
 */
import Link from 'next/link';

export default function SignupPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--background)' }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4" style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            EV
          </div>
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>Create your vault</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Free forever. No credit card.</p>
        </div>

        {/* Card */}
        <div className="p-8 rounded-3xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex flex-col gap-4 mb-6">
            <input
              type="text"
              placeholder="Your name"
              className="w-full bg-transparent text-sm border rounded-xl px-4 py-3 outline-none"
              style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
            />
            <input
              type="email"
              placeholder="Email address"
              className="w-full bg-transparent text-sm border rounded-xl px-4 py-3 outline-none"
              style={{ borderColor: 'var(--border-warm)', color: 'var(--foreground)' }}
            />
          </div>

          <button
            className="w-full py-3.5 rounded-xl text-sm font-semibold mb-4 transition-all hover:scale-105"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            Create Free Vault
          </button>

          <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
            By signing up, you agree that your memories are yours — we never read them.
          </p>
        </div>

        <p className="text-center text-sm mt-6" style={{ color: 'var(--text-muted)' }}>
          Already have a vault?{' '}
          <Link href="/login" style={{ color: 'var(--accent-gold)' }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
