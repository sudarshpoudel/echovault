/**
 * T29 — Memory Interviewer Agent
 * AI-guided interview that asks curated questions and guides the user to record answers.
 * Uses the same 42-question library as Ask Your Family, plus additional deeper questions.
 */
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Mic, PenLine, SkipForward, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getDevVaultId } from '@/lib/devSession';

interface InterviewQuestion {
  id: number;
  category: string;
  emoji: string;
  question: string;
  followUp: string;
}

const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  { id: 1, category: 'Origins', emoji: '🌱', question: "Tell me where you were born and what the world looked like on that day.", followUp: "What has your mother or grandmother told you about the day you arrived?" },
  { id: 2, category: 'Childhood', emoji: '🧒', question: "Describe your childhood home in as much detail as you can — room by room.", followUp: "Which room meant the most to you and why?" },
  { id: 3, category: 'Family', emoji: '👨‍👩‍👧', question: "Tell me about your parents — not their jobs, but who they were as people.", followUp: "What is the one thing you know now that you wish you had told them?" },
  { id: 4, category: 'Heritage', emoji: '🌍', question: "Where did your family come from, and what did they leave behind when they moved?", followUp: "What did the journey cost them — emotionally, not just financially?" },
  { id: 5, category: 'Youth', emoji: '🎒', question: "What did you dream of becoming when you were young?", followUp: "When did that dream change, and what changed it?" },
  { id: 6, category: 'Love', emoji: '❤️', question: "Tell me the story of how you fell in love for the first time.", followUp: "What did love teach you that nothing else could?" },
  { id: 7, category: 'Hardship', emoji: '⛈', question: "Tell me about the hardest thing you have ever lived through.", followUp: "Who was by your side, and how did that change you?" },
  { id: 8, category: 'Pride', emoji: '🌟', question: "What are you most proud of in your entire life?", followUp: "Who taught you to believe you were capable of that?" },
  { id: 9, category: 'Wisdom', emoji: '📖', question: "What do you know now that you would go back and tell your younger self?", followUp: "Is there anyone you wish had told you that earlier?" },
  { id: 10, category: 'Legacy', emoji: '💌', question: "If your grandchildren read only one story from your life, which one would you choose?", followUp: "What do you most want them to understand about who you were?" },
  { id: 11, category: 'Food', emoji: '🍜', question: "Tell me about the meal you remember most from your childhood.", followUp: "Who cooked it, and what did it smell like?" },
  { id: 12, category: 'Music', emoji: '🎵', question: "What song takes you back to a specific moment in your life?", followUp: "Play it in your mind and describe everything you see." },
  { id: 13, category: 'Place', emoji: '🏠', question: "Describe the place in the world where you have felt most at home.", followUp: "Why that place, and do you carry it with you still?" },
  { id: 14, category: 'Change', emoji: '🔄', question: "Tell me about the moment that changed everything — the pivot point of your life.", followUp: "Looking back, would you change it?" },
  { id: 15, category: 'Faith', emoji: '🙏', question: "What do you believe in — not religion necessarily, but what sustains you when things are hardest?", followUp: "Where did that belief come from?" },
];

type InterviewState = 'intro' | 'asking' | 'complete';

export default function InterviewPage() {
  const router = useRouter();
  const [state, setState] = useState<InterviewState>('intro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [recordedIds, setRecordedIds] = useState<Set<number>>(new Set());
  // Skips are tracked to drive `skip()`; the set itself is not rendered.
  const [, setSkippedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const vaultId = getDevVaultId();
    if (!vaultId) { router.push('/signup'); }
  }, [router]);

  const current = INTERVIEW_QUESTIONS[currentIdx];
  const totalAnswered = recordedIds.size;
  const progress = Math.round((currentIdx / INTERVIEW_QUESTIONS.length) * 100);

  function next() {
    if (currentIdx < INTERVIEW_QUESTIONS.length - 1) {
      setCurrentIdx((i) => i + 1);
      setShowFollowUp(false);
    } else {
      setState('complete');
    }
  }

  function skip() {
    setSkippedIds((s) => new Set([...s, current.id]));
    next();
  }

  function markRecorded() {
    setRecordedIds((s) => new Set([...s, current.id]));
    next();
  }

  if (state === 'intro') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <Link href="/vault" className="inline-flex items-center gap-1.5 text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Back
        </Link>
        <div className="text-center py-10">
          <div className="text-6xl mb-6">🎙</div>
          <h1 className="text-3xl font-bold mb-4" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Memory Interview
          </h1>
          <p className="text-base leading-relaxed mb-4" style={{ color: 'var(--text-muted)', maxWidth: 420, margin: '0 auto 16px' }}>
            A guided interview with {INTERVIEW_QUESTIONS.length} questions — the ones children always mean to ask but never do.
            Each question helps you record a memory before it&apos;s too late.
          </p>
          <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
            You can record audio, write a story, or skip any question. Take your time. This is not a test.
          </p>
          <button
            onClick={() => setState('asking')}
            className="px-8 py-3.5 rounded-xl text-base font-semibold"
            style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
          >
            Begin Interview →
          </button>
        </div>
      </div>
    );
  }

  if (state === 'complete') {
    return (
      <div className="p-6 md:p-10 max-w-2xl">
        <div className="text-center py-10">
          <div className="text-6xl mb-6">💌</div>
          <h1 className="text-3xl font-bold mb-4" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
            Interview Complete
          </h1>
          <p className="text-base mb-2" style={{ color: 'var(--text-muted)' }}>
            {totalAnswered} of {INTERVIEW_QUESTIONS.length} questions answered.
          </p>
          <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
            Any recordings you saved are now available in your development vault. Thank you.
          </p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => { setState('intro'); setCurrentIdx(0); setRecordedIds(new Set()); setSkippedIds(new Set()); }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm border"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              <RefreshCw size={14} /> Start Over
            </button>
            <Link href="/vault/timeline"
              className="px-5 py-2.5 rounded-xl text-sm font-medium"
              style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}>
              View Your Memories
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <Link href="/vault" className="inline-flex items-center gap-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          <ChevronLeft size={16} /> Exit
        </Link>
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {currentIdx + 1} / {INTERVIEW_QUESTIONS.length} · {totalAnswered} recorded
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1 rounded-full mb-8 overflow-hidden" style={{ background: 'var(--border)' }}>
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, background: 'var(--accent-gold)' }} />
      </div>

      {/* Question card */}
      <div className="p-8 rounded-3xl border mb-6" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 mb-5">
          <span className="text-xl">{current.emoji}</span>
          <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
            {current.category}
          </span>
          {recordedIds.has(current.id) && <span className="text-xs ml-auto" style={{ color: '#4caf72' }}>✓ Recorded</span>}
        </div>

        <h2 className="text-xl font-bold mb-4 leading-snug" style={{ color: 'var(--foreground)', fontFamily: 'Georgia, serif' }}>
          {current.question}
        </h2>

        {showFollowUp && (
          <div className="mt-4 p-4 rounded-2xl border" style={{ borderColor: 'var(--border-warm)', background: 'rgba(201,168,76,0.04)' }}>
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--accent-gold)' }}>Follow-up question</p>
            <p className="text-base" style={{ color: 'var(--foreground)' }}>{current.followUp}</p>
          </div>
        )}

        {!showFollowUp && (
          <button onClick={() => setShowFollowUp(true)} className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
            + Show follow-up question
          </button>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex flex-col gap-3">
        <Link
          href={`/record?title=${encodeURIComponent(current.question.replace(/\?$/, ''))}`}
          onClick={markRecorded}
          className="flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold"
          style={{ background: 'var(--accent-gold)', color: '#0d0d0d' }}
        >
          <Mic size={16} /> Record This Answer
        </Link>

        <Link
          href={`/record?quick=1&title=${encodeURIComponent(current.question.replace(/\?$/, ''))}`}
          onClick={markRecorded}
          className="flex items-center justify-center gap-2 py-3 rounded-xl text-sm border"
          style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
        >
          <PenLine size={15} /> Write This Answer
        </Link>

        <div className="flex gap-3">
          <button
            onClick={skip}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm border"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            <SkipForward size={14} /> Skip
          </button>
          <button
            onClick={next}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm border"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
