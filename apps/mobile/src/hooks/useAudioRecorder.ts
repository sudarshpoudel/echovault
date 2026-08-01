/**
 * useAudioRecorder — manages the Expo AV recording lifecycle.
 *
 * Handles:
 *   - Permission request
 *   - Start / stop / pause / resume
 *   - Duration tracking
 *   - Audio cleanup on unmount
 *
 * SECURITY:
 *   - Recording URI never logged
 *   - Audio stored in app sandbox only until user explicitly saves
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Audio } from 'expo-av';

export type RecordingState = 'idle' | 'requesting' | 'recording' | 'paused' | 'stopped';

export interface AudioRecorderResult {
  state: RecordingState;
  durationMs: number;
  hasPermission: boolean | null;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<string | null>; // returns file URI or null
  discard: () => Promise<void>;
  formattedDuration: string;
}

export function useAudioRecorder(): AudioRecorderResult {
  const [state, setState] = useState<RecordingState>('idle');
  const [durationMs, setDurationMs] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup on unmount — never leave recording active
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => { /* cleanup: teardown failures are not actionable */ });
      }
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    const { status } = await Audio.requestPermissionsAsync();
    const granted = status === 'granted';
    setHasPermission(granted);
    return granted;
  }, []);

  const start = useCallback(async () => {
    setState('requesting');
    const granted = await requestPermission();
    if (!granted) {
      setState('idle');
      return;
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    const { recording } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY,
    );
    recordingRef.current = recording;

    setDurationMs(0);
    setState('recording');

    timerRef.current = setInterval(() => {
      setDurationMs((prev) => prev + 500);
    }, 500);
  }, [requestPermission]);

  const pause = useCallback(async () => {
    if (!recordingRef.current || state !== 'recording') return;
    await recordingRef.current.pauseAsync();
    if (timerRef.current) clearInterval(timerRef.current);
    setState('paused');
  }, [state]);

  const resume = useCallback(async () => {
    if (!recordingRef.current || state !== 'paused') return;
    await recordingRef.current.startAsync();
    setState('recording');
    timerRef.current = setInterval(() => {
      setDurationMs((prev) => prev + 500);
    }, 500);
  }, [state]);

  const stop = useCallback(async (): Promise<string | null> => {
    if (!recordingRef.current) return null;
    if (timerRef.current) clearInterval(timerRef.current);

    await recordingRef.current.stopAndUnloadAsync();
    const uri = recordingRef.current.getURI();
    recordingRef.current = null;
    setState('stopped');
    return uri ?? null;
  }, []);

  const discard = useCallback(async () => {
    if (recordingRef.current) {
      if (timerRef.current) clearInterval(timerRef.current);
      await recordingRef.current.stopAndUnloadAsync().catch(() => { /* cleanup: teardown failures are not actionable */ });
      recordingRef.current = null;
    }
    setDurationMs(0);
    setState('idle');
  }, []);

  const totalSec = Math.floor(durationMs / 1000);
  const formattedDuration = `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;

  return {
    state,
    durationMs,
    hasPermission,
    start,
    pause,
    resume,
    stop,
    discard,
    formattedDuration,
  };
}
