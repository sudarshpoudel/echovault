/**
 * Onboarding Modal — shown once to new users on first visit.
 * Dismissed flag stored in localStorage so it never shows again.
 * Three steps: Welcome → Core actions → Privacy promise.
 */
'use client';

import { useState, useSyncExternalStore } from 'react';
import { Mic, BookOpen, Shield, X, ChevronRight, Wand2 } from 'lucide-react';
import Link from 'next/link';

const ONBOARDING_KEY = 'echovault_onboarding_done';

const onboardingListeners = new Set<() => void>();

function emitOnboardingChange(): void {
  for (const listener of onboardingListeners) listener();
}

function subscribeToOnboarding(listener: () => void): () => void {
  onboardingListeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    onboardingListeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useOnboardingState() {
  // Read the flag from localStorage directly rather than copying it into state
  // inside an effect. The effect version rendered once as "hidden", then again
  // as "visible", which is both a wasted render and a visible flash.
  const dismissed = useSyncExternalStore(
    subscribeToOnboarding,
    () => localStorage.getItem(ONBOARDING_KEY) !== null,
    () => true // server render: never flash the modal before hydration
  );
  const show = !dismissed;

  function dismiss() {
    localStorage.setItem(ONBOARDING_KEY, '1');
    emitOnboardingChange();
  }

  return { show, dismiss };
}

const STEPS = [
  {
    icon: Mic,
    iconBg: 'rgba(201,168,76,0.12)',
    iconColor: 'var(--accent-gold)',
    title: 'Capture a voice or a story',
    desc: 'Record your parent\'s voice, write a story, or upload an old audio file. EchoVault preserves it exactly as it was told.',
    cta: null,
  },
  {
    icon: BookOpen,
    iconBg: 'rgba(201,168,76,0.12)',
    iconColor: 'var(--accent-gold)',
    title: 'Build a living timeline',
    desc: 'Every memory is placed on a timeline by when it happened — not when you recorded it. Your family\'s full history, in order.',
    cta: null,
  },
  {
    icon: Wand2,
    iconBg: 'rgba(126,184,247,0.12)',
    iconColor: '#7eb8f7',
    title: 'Multilingual narration is planned',
    desc: 'The target experience includes clearly labeled AI narration in Nepali, Hindi, English, and other languages. The production pipeline is not connected yet.',
    cta: null,
  },
  {
    icon: Shield,
    iconBg: 'rgba(76,175,114,0.12)',
    iconColor: '#4caf72',
    title: 'Privacy is a release requirement',
    desc: 'Client-held encryption, recovery, and portable exports are requirements—not completed features. This development build may store readable content.',
    cta: '/record',
    ctaLabel: 'Record your first memory',
  },
];

interface OnboardingModalProps {
  onDismiss: () => void;
}

export default function OnboardingModal({ onDismiss }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const Icon = current.icon;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="modal-card w-full max-w-sm rounded-3xl border overflow-hidden"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border-warm)' }}
      >
        {/* Close */}
        <div className="flex justify-end px-5 pt-5">
          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Skip onboarding"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 pb-3 text-center">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: current.iconBg }}
          >
            <Icon size={28} style={{ color: current.iconColor }} />
          </div>
          <h2 className="text-xl font-bold mb-3 leading-tight" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            {current.title}
          </h2>
          <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
            {current.desc}
          </p>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              className="rounded-full transition-all"
              style={{
                width: i === step ? 20 : 6,
                height: 6,
                background: i === step ? 'var(--accent-gold)' : 'var(--border-warm)',
              }}
              aria-label={`Go to step ${i + 1}`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="px-6 pb-6 flex flex-col gap-2">
          {isLast && current.cta ? (
            <Link
              href={current.cta}
              onClick={onDismiss}
              className="w-full py-3.5 rounded-xl text-sm font-semibold text-center flex items-center justify-center gap-2"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
            >
              <Mic size={15} /> {current.ctaLabel}
            </Link>
          ) : (
            <button
              onClick={() => setStep((s) => Math.min(s + 1, STEPS.length - 1))}
              className="w-full py-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
            >
              Next <ChevronRight size={15} />
            </button>
          )}
          <button
            onClick={onDismiss}
            className="w-full py-2.5 text-sm"
            style={{ color: 'var(--text-muted)' }}
          >
            {isLast ? 'Maybe later' : 'Skip for now'}
          </button>
        </div>
      </div>
    </div>
  );
}
