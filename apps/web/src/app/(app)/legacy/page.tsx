/**
 * T30 — The Last Memory Protocol
 *
 * GATED OFF BY DEFAULT. The interactive flow collects a final message to a family
 * member and then discards it: nothing is encrypted, saved, scheduled, or
 * delivered. A warning banner is not sufficient protection for that, because the
 * cost of a user ignoring it is losing the last thing they wanted to say.
 *
 * Constitution 3 requires clinical, legal, cultural, and accessibility review for
 * bereavement and legacy experiences; principle 8 requires experimental work to
 * have exit criteria and a path to removal. Until those are met this route
 * renders a non-interactive concept page.
 *
 * To work on the prototype locally, set in apps/web/.env.local:
 *   NEXT_PUBLIC_ENABLE_LEGACY_PROTOTYPE=true
 *
 * This flag must never be enabled in a deployed environment. Re-enabling it is a
 * product decision requiring an ADR, not a configuration change.
 */
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Lock, Heart, Mic, PenLine, Users, AlertCircle } from 'lucide-react';

type LegacyStep = 'intro' | 'type' | 'compose' | 'seal' | 'complete';

interface LegacyMessage {
  type: 'voice' | 'letter';
  recipient: string;
  occasion: string;
  unlockYear: string;
  content: string;
  sealed: boolean;
}

const OCCASIONS = [
  'When they graduate',
  'On their wedding day',
  'When they become a parent',
  'When they turn 18',
  'When they turn 30',
  'When they turn 50',
  'When I am no longer here',
  'On a date I will choose',
];

const OPENING_THOUGHTS = [
  "Every family deserves to hear the voice of those they lost.",
  "The stories you carry deserve to outlive you.",
  "Some words can only be said once. They deserve somewhere careful to live.",
  "Your grandchildren deserve to know who you were at 30.",
];

const LEGACY_PROTOTYPE_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_LEGACY_PROTOTYPE === 'true';

/** Non-interactive concept page. Collects nothing. */
function LegacyConceptPage() {
  return (
    <div className="p-6 md:p-10 max-w-2xl">
      <Link href="/vault" className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
        <ChevronLeft size={16} /> Back to Vault
      </Link>

      <div className="text-center py-8 mb-6">
        <div className="text-5xl mb-6">💌</div>
        <h1 className="text-3xl font-bold mb-3" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          The Last Memory Protocol
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          A planned way to leave a message for the people you love, opened at a moment you choose.
        </p>
      </div>

      <div className="mb-6 flex items-start gap-3 p-4 rounded-2xl border" style={{ borderColor: 'rgba(232,80,48,0.3)', background: 'rgba(232,80,48,0.05)' }}>
        <AlertCircle size={15} style={{ color: '#e85030', flexShrink: 0, marginTop: 2 }} />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          This feature is not available. The composer is switched off rather than shown with a
          warning, because a message written here would not be saved, scheduled, or delivered —
          and losing it is not a risk worth taking with something written once.
        </p>
      </div>

      <div className="mb-6 p-5 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>What it must do before release</p>
        <div className="flex flex-col gap-3">
          {[
            { emoji: '🩺', title: 'Grief-informed review', desc: 'Designed with clinical input, not written by intuition.' },
            { emoji: '🔐', title: 'Verified encryption', desc: 'A message sealed against a key the service cannot use.' },
            { emoji: '👤', title: 'Recipient identity and consent', desc: 'Proof that the right person receives it, and agreement to receive it.' },
            { emoji: '📬', title: 'Delivery evidence', desc: 'A record that it actually arrived, and recovery when it does not.' },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="text-lg" style={{ lineHeight: 1.2 }}>{item.emoji}</span>
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{item.title}</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed mb-6" style={{ color: 'var(--text-muted)' }}>
        In the meantime, recording an ordinary memory is real and is saved. That is the part of
        this product that works today.
      </p>

      <Link
        href="/record"
        className="inline-flex items-center justify-center w-full py-3.5 rounded-xl text-base font-semibold"
        style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
      >
        Record a memory instead
      </Link>
    </div>
  );
}

export default function LastMemoryPage() {
  const [step, setStep] = useState<LegacyStep>('intro');
  const [message, setMessage] = useState<Partial<LegacyMessage>>({});
  // Lazy initialiser: Math.random() is impure, so calling it inline during render
  // makes the render non-deterministic and breaks under StrictMode double-render.
  const [thoughtIdx] = useState(() => Math.floor(Math.random() * OPENING_THOUGHTS.length));

  if (!LEGACY_PROTOTYPE_ENABLED) return <LegacyConceptPage />;

  if (step === 'intro') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <Link href="/vault" className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back to Vault
        </Link>

        <div className="mb-6 flex items-start gap-3 p-4 rounded-2xl border" style={{ borderColor: 'rgba(232,80,48,0.3)', background: 'rgba(232,80,48,0.05)' }}>
          <AlertCircle size={15} style={{ color: '#e85030', flexShrink: 0, marginTop: 2 }} />
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Concept prototype only. This flow does not encrypt, save, schedule, or deliver a message. Do not enter sensitive content.
          </p>
        </div>

        {/* Sacred header */}
        <div className="text-center py-8 mb-6">
          <div className="text-5xl mb-6">💌</div>
          <h1 className="text-3xl font-bold mb-4" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif', letterSpacing: '-0.02em' }}>
            The Last Memory Protocol
          </h1>
          <p className="text-lg italic mb-6" style={{ color: 'var(--text-muted)', fontFamily: 'Georgia, serif' }}>
            &quot;{OPENING_THOUGHTS[thoughtIdx]}&quot;
          </p>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)', maxWidth: 400, margin: '0 auto' }}>
            A private, guided experience to record sealed messages, final greetings,
            and time-locked letters for the people you love — including those not yet born.
          </p>
        </div>

        {/* What this is */}
        <div className="mb-6 p-5 rounded-2xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>What the future experience could support</p>
          <div className="flex flex-col gap-3">
            {[
              { emoji: '🎙', title: 'A voice message', desc: 'Your voice, playing to someone you love on a day you choose.' },
              { emoji: '💌', title: 'A sealed letter', desc: 'Written words, locked until the moment is right.' },
              { emoji: '🔐', title: 'A time capsule', desc: 'A collection of memories and words, unsealed on a date or life event.' },
              { emoji: '👶', title: 'A message to the unborn', desc: 'A letter to a grandchild not yet born, from a grandparent they may never meet.' },
            ].map(({ emoji, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <span className="text-xl flex-shrink-0">{emoji}</span>
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{title}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sensitivity note */}
        <div className="mb-8 flex items-start gap-3 p-4 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'rgba(201,168,76,0.03)' }}>
          <Heart size={15} style={{ color: 'var(--accent-gold)', flexShrink: 0, marginTop: 2 }} />
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Any release of this feature will require grief-informed review, verified encryption,
            recipient identity and consent controls, recovery rules, and reliable delivery evidence.
          </p>
        </div>

        <button
          onClick={() => setStep('type')}
          className="w-full py-3.5 rounded-xl text-base font-semibold"
          style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
        >
          Explore the Concept →
        </button>
      </div>
    );
  }

  if (step === 'type') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <button onClick={() => setStep('intro')} className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back
        </button>

        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          What would you like to create?
        </h2>
        <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>There is no wrong answer.</p>

        <div className="flex flex-col gap-4">
          <button
            onClick={() => { setMessage({ ...message, type: 'voice' }); setStep('compose'); }}
            className="flex items-center gap-4 p-6 rounded-2xl border transition-all memory-glow text-left"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(201,168,76,0.12)' }}>
              <Mic size={22} style={{ color: 'var(--accent-gold)' }} />
            </div>
            <div>
              <p className="text-base font-semibold mb-1" style={{ color: 'var(--foreground)' }}>A Voice Message</p>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Record your voice. They will hear you exactly as you sound today.
              </p>
            </div>
          </button>

          <button
            onClick={() => { setMessage({ ...message, type: 'letter' }); setStep('compose'); }}
            className="flex items-center gap-4 p-6 rounded-2xl border transition-all memory-glow text-left"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(201,168,76,0.12)' }}>
              <PenLine size={22} style={{ color: 'var(--accent-gold)' }} />
            </div>
            <div>
              <p className="text-base font-semibold mb-1" style={{ color: 'var(--foreground)' }}>A Written Letter</p>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Write everything you have always wanted to say. In your own words.
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (step === 'compose') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <button onClick={() => setStep('type')} className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back
        </button>

        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          Who is this for?
        </h2>
        <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>And when should they receive it?</p>

        <div className="flex flex-col gap-4 mb-6">
          {/* Recipient */}
          <div>
            <label htmlFor="who-is-this-message-for" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>
              <Users size={11} style={{ display: 'inline', marginRight: 4 }} />
              Who is this message for?
            </label>
            <input id="who-is-this-message-for"
              type="text"
              placeholder="e.g. My son Aryan, My unborn grandchildren, My daughter"
              value={message.recipient ?? ''}
              onChange={(e) => setMessage({ ...message, recipient: e.target.value })}
              className="w-full text-sm px-4 py-3 rounded-xl border outline-none"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Occasion */}
          <div>
            <label htmlFor="when-should-this-be-unsealed" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>
              <Lock size={11} style={{ display: 'inline', marginRight: 4 }} />
              When should this be unsealed?
            </label>
            <select id="when-should-this-be-unsealed"
              value={message.occasion ?? ''}
              onChange={(e) => setMessage({ ...message, occasion: e.target.value })}
              className="w-full text-sm px-4 py-3 rounded-xl border outline-none"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
            >
              <option value="">Choose a moment…</option>
              {OCCASIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        </div>

        {/* For voice: link to record page */}
        {message.type === 'voice' && (
          <Link
            href={`/record?title=${encodeURIComponent(`Last Message to ${message.recipient ?? 'my family'}`)}`}
            onClick={() => setStep('seal')}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-base font-semibold mb-3"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            <Mic size={16} /> Go Record My Voice →
          </Link>
        )}

        {/* For written: textarea */}
        {message.type === 'letter' && (
          <>
            <div className="mb-4">
              <label htmlFor="your-message" className="text-xs mb-1.5 block" style={{ color: 'var(--text-muted)' }}>Your message</label>
              <textarea id="your-message"
                rows={8}
                placeholder={`Dear ${message.recipient || 'my family'},\n\nI want you to know…`}
                value={message.content ?? ''}
                onChange={(e) => setMessage({ ...message, content: e.target.value })}
                className="story-textarea w-full text-sm"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--foreground)', padding: '16px', borderRadius: '16px', border: '1px solid var(--border)' }}
              />
            </div>
            <button
              onClick={() => setStep('seal')}
              disabled={!message.content || !message.recipient}
              className="w-full py-3.5 rounded-xl text-base font-semibold mb-3"
              style={{
                background: 'var(--accent-gold)',
                color: '#0d0d0d',
                opacity: (!message.content || !message.recipient) ? 0.5 : 1,
              }}
            >
              Continue to Seal →
            </button>
          </>
        )}
      </div>
    );
  }

  if (step === 'seal') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <button onClick={() => setStep('compose')} className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back
        </button>

        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🔐</div>
          <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Seal Your Message
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            This screen previews a future sealing experience. It does not encrypt, persist,
            schedule, or deliver the content entered in this prototype.
          </p>
        </div>

        <div className="p-5 rounded-2xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-muted)' }}>For</span>
              <span style={{ color: 'var(--foreground)', fontWeight: 600 }}>{message.recipient || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-muted)' }}>Unseals</span>
              <span style={{ color: 'var(--foreground)', fontWeight: 600 }}>{message.occasion || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-muted)' }}>Type</span>
              <span style={{ color: 'var(--foreground)', fontWeight: 600 }}>{message.type === 'voice' ? '🎙 Voice message' : '💌 Written letter'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3 p-4 rounded-xl mb-6" style={{ background: 'rgba(201,168,76,0.04)', border: '1px solid var(--border-warm)' }}>
          <AlertCircle size={14} style={{ color: 'var(--accent-gold)', flexShrink: 0, marginTop: 1 }} />
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            No access condition is enforced in this build, and no recipient will be notified.
            Leave the flow to discard the prototype state.
          </p>
        </div>

        <button
          onClick={() => setStep('complete')}
          className="w-full py-3.5 rounded-xl text-base font-semibold mb-3"
          style={{ background: '#e85030', color: '#fff' }}
        >
          Preview Sealing
        </button>

        <button
          onClick={() => setStep('compose')}
          className="w-full py-3 rounded-xl text-sm border"
          style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
        >
          Make Changes First
        </button>
      </div>
    );
  }

  // complete
  return (
    <div className="p-6 md:p-10 max-w-2xl">
      <div className="text-center py-10">
        <div className="text-6xl mb-6">💌</div>
        <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          Concept preview complete.
        </h2>
        <p className="text-base mb-2" style={{ color: 'var(--text-muted)' }}>
          Nothing was saved or scheduled for {message.recipient || 'your family'}.
        </p>
        <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
          A production version requires the trust and safety gates described above.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={() => { setStep('intro'); setMessage({}); }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm border"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            Create Another
          </button>
          <Link href="/vault"
            className="px-5 py-2.5 rounded-xl text-sm font-medium"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
            Return to Vault
          </Link>
        </div>
      </div>
    </div>
  );
}
