/**
 * WaveformBar — animated audio waveform visualizer.
 * Uses simple random height bars animated while recording/playing.
 */

import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { Colors } from '../theme';

const BAR_COUNT = 36;

interface Props {
  isActive: boolean;
  progressPercent?: number; // for playback progress tint
  color?: string;
}

export function WaveformBar({ isActive, progressPercent = 0, color = Colors.accentGold }: Props) {
  const animations = useRef(
    Array.from({ length: BAR_COUNT }, () => new Animated.Value(8)),
  ).current;

  useEffect(() => {
    if (!isActive) {
      animations.forEach((anim) => {
        Animated.spring(anim, { toValue: 8, useNativeDriver: false }).start();
      });
      return;
    }

    const loops = animations.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 30),
          Animated.timing(anim, {
            toValue: 12 + Math.random() * 28,
            duration: 300 + Math.random() * 200,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 8,
            duration: 300 + Math.random() * 200,
            useNativeDriver: false,
          }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [isActive, animations]);

  return (
    <View style={styles.container}>
      {animations.map((anim, i) => {
        const isFilled = progressPercent > 0 && (i / BAR_COUNT) * 100 < progressPercent;
        return (
          <Animated.View
            key={i}
            style={[
              styles.bar,
              {
                height: anim,
                backgroundColor: isFilled ? color : Colors.borderWarm,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 48,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
});
