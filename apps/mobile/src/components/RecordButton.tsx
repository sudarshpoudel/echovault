/**
 * RecordButton — the central recording control.
 * Large, obvious, designed to be used one-handed.
 */

import React from 'react';
import {
  TouchableOpacity,
  View,
  StyleSheet,
  Animated,
  useRef,
  useEffect,
} from 'react-native';
import { Colors, Radius } from '../theme';
import type { RecordingState } from '../hooks/useAudioRecorder';

// Fix: useRef and useEffect from react, not react-native
import { useRef as useRefR, useEffect as useEffectR } from 'react';

interface Props {
  state: RecordingState;
  onPress: () => void;
}

export function RecordButton({ state, onPress }: Props) {
  const pulse = useRefR(new Animated.Value(1)).current;

  useEffectR(() => {
    if (state === 'recording') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.12, duration: 700, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1.0, duration: 700, useNativeDriver: true }),
        ]),
      ).start();
    } else {
      pulse.stopAnimation();
      pulse.setValue(1);
    }
  }, [state, pulse]);

  const isRecording = state === 'recording';
  const isPaused = state === 'paused';

  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        style={[
          styles.button,
          {
            backgroundColor: isRecording
              ? Colors.error
              : isPaused
              ? Colors.accentAmber
              : Colors.accentGold,
          },
        ]}
      >
        <View
          style={[
            styles.inner,
            {
              backgroundColor: isRecording ? Colors.error : 'transparent',
              borderRadius: isRecording ? Radius.sm : Radius.full,
              width: isRecording ? 28 : 32,
              height: isRecording ? 28 : 32,
              borderWidth: isRecording ? 0 : 3,
              borderColor: '#0d0d0d',
            },
          ]}
        />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: Colors.accentGold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  inner: {},
});
