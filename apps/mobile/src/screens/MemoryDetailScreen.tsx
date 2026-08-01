/**
 * MemoryDetailScreen — shows a single memory with:
 *  - Audio playback
 *  - Prototype selector for 20 target narration languages
 *  - Photo gallery
 *  - Transcript
 *  - Timeline context
 */

import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { Colors, Spacing, Radius } from '../theme';
import { WaveformBar } from '../components/WaveformBar';
import { NarrationPlayer } from '../components/NarrationPlayer';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import type { AppNavigation } from '../navigation/RootNavigator';

// Placeholder memory data
const MEMORY = {
  id: '1',
  title: "Dad talking about his first job in Kathmandu",
  person: 'Dad',
  year: 1987,
  location: 'Kathmandu, Nepal',
  recordedOn: '2015',
  audioUri: null as string | null, // null = placeholder
  transcript: `I was 22 years old when I got my first job. It was at a small accounting firm in New Road. Your grandfather didn't think I should take it — he wanted me to stay in the village and help with the farm.

But I had this feeling. This pull toward the city. I remember the bus ride from Sindhupalchok to Kathmandu — six hours on those mountain roads, with all my things in one bag.

When I arrived, I had exactly 200 rupees in my pocket. I found a room in Ason for 80 rupees a month. I lived on chiura and tea for three months before my first paycheck.

But I was happy. I was so happy. I would walk to work every morning and think, this is it. This is where my life begins.`,
  photos: [
    { id: 'p1', caption: 'Dad outside the accounting firm, 1987' },
    { id: 'p2', caption: 'New Road, Kathmandu, 1987' },
  ],
};

interface Props {
  navigation: AppNavigation;
  route: { params: { memoryId: string } };
}

export function MemoryDetailScreen({ navigation }: Props) {
  const player = useAudioPlayer(MEMORY.audioUri);

  async function handleNarration(_memoryId: string, _langCode: string) {
    // TODO: call API to queue narration job, then poll for signed audio URL
    // setTimeout's callback takes no arguments, so the Promise executor's
    // resolve cannot be passed directly under strict checking.
    await new Promise<void>((resolve) => { setTimeout(() => resolve(), 1500); }); // simulate
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Back */}
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>← Timeline</Text>
        </TouchableOpacity>

        {/* Header */}
        <Text style={styles.title}>{MEMORY.title}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaItem}>👤 {MEMORY.person}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaItem}>🕰 {MEMORY.year}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaItem}>📍 {MEMORY.location}</Text>
        </View>
        <Text style={styles.recordedOn}>Recorded in {MEMORY.recordedOn}</Text>

        {/* Audio player */}
        <View style={styles.playerCard}>
          <Text style={styles.playerLabel}>Original Recording</Text>
          <WaveformBar
            isActive={player.state === 'playing'}
            progressPercent={player.progressPercent}
          />
          <View style={styles.playerControls}>
            <TouchableOpacity
              onPress={() => { void (player.state === 'playing' ? player.pause() : player.play()); }}
              style={styles.playButton}
            >
              <Text style={styles.playButtonIcon}>
                {player.state === 'playing' ? '⏸' : '▶'}
              </Text>
            </TouchableOpacity>
            <Text style={styles.playerTime}>
              {player.formattedPosition} / {player.formattedDuration}
            </Text>
          </View>
        </View>

        {/* AI Narration */}
        <NarrationPlayer
          memoryId={MEMORY.id}
          onRequestNarration={handleNarration}
        />

        {/* Photos */}
        {MEMORY.photos.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Photos</Text>
            <View style={styles.photoGrid}>
              {MEMORY.photos.map((photo) => (
                <View key={photo.id} style={styles.photoPlaceholder}>
                  <Text style={styles.photoIcon}>📷</Text>
                  <Text style={styles.photoCaption}>{photo.caption}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Transcript */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Transcript</Text>
          <View style={styles.transcriptCard}>
            <Text style={styles.transcriptText}>{MEMORY.transcript}</Text>
          </View>
        </View>

        {/* Time-lock CTA */}
        <TouchableOpacity style={styles.timeLockCta}>
          <Text style={styles.timeLockIcon}>🔒</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.timeLockTitle}>Add a Time Lock</Text>
            <Text style={styles.timeLockSubtitle}>
              Seal this memory until a future date — a gift for your grandchildren
            </Text>
          </View>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  back: { marginBottom: Spacing.sm },
  backText: { color: Colors.textMuted, fontSize: 14 },
  title: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    fontFamily: 'Georgia',
  },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  metaItem: { color: Colors.textMuted, fontSize: 13 },
  metaDot: { color: Colors.border, fontSize: 13 },
  recordedOn: { color: Colors.textMuted, fontSize: 12, marginTop: -4 },
  playerCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  playerLabel: { color: Colors.textMuted, fontSize: 12 },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonIcon: { fontSize: 16, color: '#0d0d0d' },
  playerTime: { color: Colors.textMuted, fontSize: 13 },
  section: { gap: Spacing.sm },
  sectionTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  photoGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  photoPlaceholder: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    padding: Spacing.sm,
  },
  photoIcon: { fontSize: 28 },
  photoCaption: { color: Colors.textMuted, fontSize: 11, textAlign: 'center' },
  transcriptCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  transcriptText: {
    color: Colors.textMuted,
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Georgia',
  },
  timeLockCta: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderWarm,
    gap: Spacing.sm,
  },
  timeLockIcon: { fontSize: 20, marginTop: 2 },
  timeLockTitle: { color: Colors.textPrimary, fontSize: 14, fontWeight: '600' },
  timeLockSubtitle: { color: Colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 2 },
});
