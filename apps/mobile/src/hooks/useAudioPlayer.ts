/**
 * useAudioPlayer — load and play a remote or local audio URI.
 *
 * SECURITY: URI is a signed, time-limited URL — never stored in plain logs.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Audio } from 'expo-av';

export type PlayerState = 'idle' | 'loading' | 'playing' | 'paused' | 'finished' | 'error';

export interface AudioPlayerResult {
  state: PlayerState;
  durationMs: number;
  positionMs: number;
  progressPercent: number;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  seekTo: (positionMs: number) => Promise<void>;
  formattedPosition: string;
  formattedDuration: string;
}

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  return `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;
}

export function useAudioPlayer(uri: string | null): AudioPlayerResult {
  const [state, setState] = useState<PlayerState>('idle');
  const [durationMs, setDurationMs] = useState(0);
  const [positionMs, setPositionMs] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    if (!uri) return;

    let mounted = true;
    setState('loading');

    Audio.Sound.createAsync(
      { uri },
      { shouldPlay: false },
      (status) => {
        if (!mounted || !status.isLoaded) return;
        setDurationMs(status.durationMillis ?? 0);
        setPositionMs(status.positionMillis);
        if (status.didJustFinish) setState('finished');
      },
    ).then(({ sound }) => {
      if (!mounted) {
        // Unmounted before the sound finished loading — discard it. Nothing can
        // act on a failure here, but the promise must not float.
        void sound.unloadAsync();
        return;
      }
      soundRef.current = sound;
      setState('paused');
    }).catch(() => {
      if (mounted) setState('error');
    });

    return () => {
      mounted = false;
      soundRef.current?.unloadAsync().catch(() => { /* cleanup: teardown failures are not actionable */ });
      soundRef.current = null;
    };
  }, [uri]);

  const play = useCallback(async () => {
    if (!soundRef.current) return;
    await soundRef.current.playAsync();
    setState('playing');
  }, []);

  const pause = useCallback(async () => {
    if (!soundRef.current) return;
    await soundRef.current.pauseAsync();
    setState('paused');
  }, []);

  const seekTo = useCallback(async (ms: number) => {
    if (!soundRef.current) return;
    await soundRef.current.setPositionAsync(ms);
  }, []);

  const progressPercent = durationMs > 0 ? (positionMs / durationMs) * 100 : 0;

  return {
    state,
    durationMs,
    positionMs,
    progressPercent,
    play,
    pause,
    seekTo,
    formattedPosition: formatMs(positionMs),
    formattedDuration: formatMs(durationMs),
  };
}
