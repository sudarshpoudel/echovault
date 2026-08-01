/**
 * MemoryCard — a single memory row in lists and the timeline.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Radius, Spacing } from '../theme';

export interface MemoryCardData {
  id: string;
  encryptedTitle: string; // legacy field name; prototype sample values are readable text
  person: string;
  year: number;
  location?: string;
  durationSeconds?: number;
  hasPhoto: boolean;
  hasAudio: boolean;
  isAgeLocked: boolean;
}

interface Props {
  memory: MemoryCardData;
  onPress: (id: string) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

export function MemoryCard({ memory, onPress }: Props) {
  return (
    <TouchableOpacity
      onPress={() => onPress(memory.id)}
      activeOpacity={0.8}
      style={styles.card}
    >
      {/* Year badge */}
      <View style={styles.yearBadge}>
        <Text style={styles.yearText}>{memory.year}</Text>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {memory.isAgeLocked ? '🔒 Time-locked memory' : memory.encryptedTitle}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.metaText}>{memory.person}</Text>
          {memory.location && (
            <>
              <Text style={styles.dot}>·</Text>
              <Text style={styles.metaText} numberOfLines={1}>{memory.location}</Text>
            </>
          )}
          {memory.durationSeconds && (
            <>
              <Text style={styles.dot}>·</Text>
              <Text style={styles.metaText}>{formatDuration(memory.durationSeconds)}</Text>
            </>
          )}
        </View>
      </View>

      {/* Icons */}
      <View style={styles.icons}>
        {memory.hasAudio && <Text style={styles.icon}>🎙</Text>}
        {memory.hasPhoto && <Text style={styles.icon}>📷</Text>}
        {memory.isAgeLocked && <Text style={styles.icon}>🔒</Text>}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  yearBadge: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  yearText: {
    color: Colors.accentGold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    fontFamily: 'Georgia',
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  dot: {
    color: Colors.border,
    fontSize: 12,
  },
  icons: {
    flexDirection: 'column',
    gap: 2,
    flexShrink: 0,
  },
  icon: {
    fontSize: 14,
  },
});
