/**
 * TimelineScreen — decade-grouped memory browser.
 * The full family history, scrollable from oldest to newest.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Colors, Spacing, Radius } from '../theme';
import { MemoryCard } from '../components/MemoryCard';
import type { MemoryCardData } from '../components/MemoryCard';
import type { AppNavigation } from '../navigation/RootNavigator';

const PEOPLE_FILTERS = ['All', 'Dad', 'Mom', 'Family', 'Grandpa', 'Grandma'];

const TIMELINE: { decade: string; memories: MemoryCardData[] }[] = [
  {
    decade: '1980s',
    memories: [
      {
        id: '10', encryptedTitle: "Grandpa's arrival in Kathmandu from the village",
        person: 'Grandpa', year: 1985, location: 'Kathmandu, Nepal',
        durationSeconds: 525, hasPhoto: true, hasAudio: true, isAgeLocked: false,
      },
      {
        id: '11', encryptedTitle: "Dad's first day of university",
        person: 'Dad', year: 1987, location: 'Kathmandu, Nepal',
        durationSeconds: 272, hasPhoto: false, hasAudio: true, isAgeLocked: false,
      },
      {
        id: '12', encryptedTitle: "Mom and Dad's wedding day",
        person: 'Mom & Dad', year: 1989, location: 'Bhaktapur, Nepal',
        hasPhoto: true, hasAudio: false, isAgeLocked: false,
      },
    ],
  },
  {
    decade: '1990s',
    memories: [
      {
        id: '20', encryptedTitle: "Mom's story about the people's movement",
        person: 'Mom', year: 1990, location: 'Kathmandu, Nepal',
        durationSeconds: 738, hasPhoto: false, hasAudio: true, isAgeLocked: false,
      },
      {
        id: '21', encryptedTitle: 'First family photo after Darsan was born',
        person: 'Family', year: 1995, location: 'Kathmandu, Nepal',
        hasPhoto: true, hasAudio: false, isAgeLocked: false,
      },
    ],
  },
  {
    decade: '2000s',
    memories: [
      {
        id: '30', encryptedTitle: 'Family trip to Pokhara — the lake, the mountains',
        person: 'Family', year: 2003, location: 'Pokhara, Nepal',
        hasPhoto: true, hasAudio: false, isAgeLocked: false,
      },
      {
        id: '31', encryptedTitle: "Dad's story about leaving Nepal for work",
        person: 'Dad', year: 2008, location: 'Kathmandu, Nepal',
        durationSeconds: 1330, hasPhoto: false, hasAudio: true, isAgeLocked: false,
      },
    ],
  },
  {
    decade: '2020s',
    memories: [
      {
        id: '40', encryptedTitle: 'Letter to my grandchildren — opened in 2050',
        person: 'Dad', year: 2025, hasPhoto: false, hasAudio: true, isAgeLocked: true,
      },
    ],
  },
];

interface Props {
  navigation: AppNavigation;
}

export function TimelineScreen({ navigation }: Props) {
  const [activeFilter, setActiveFilter] = useState('All');

  const filteredTimeline = TIMELINE.map((group) => ({
    ...group,
    memories: group.memories.filter(
      (m) => activeFilter === 'All' || m.person.includes(activeFilter),
    ),
  })).filter((group) => group.memories.length > 0);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Family Timeline</Text>
        <Text style={styles.subtitle}>The full story of your family</Text>
      </View>

      {/* People filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}
      >
        {PEOPLE_FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setActiveFilter(f)}
            style={[styles.filterPill, activeFilter === f && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, activeFilter === f && styles.filterTextActive]}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Timeline */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {filteredTimeline.map(({ decade, memories }) => (
          <View key={decade} style={styles.decadeGroup}>
            {/* Decade node */}
            <View style={styles.decadeHeader}>
              <View style={styles.decadeCircle}>
                <Text style={styles.decadeText}>{decade.slice(0, 4)}</Text>
              </View>
              <Text style={styles.decadeLabel}>{decade}</Text>
            </View>

            {/* Memories */}
            <View style={styles.memoriesContainer}>
              {memories.map((memory) => (
                <MemoryCard
                  key={memory.id}
                  memory={memory}
                  onPress={(id) =>
                    navigation.navigate('MemoryDetail', { memoryId: id })
                  }
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: {
    color: Colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    fontFamily: 'Georgia',
  },
  subtitle: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  filterScroll: { maxHeight: 48 },
  filterContent: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterPillActive: {
    borderColor: Colors.accentGold,
    backgroundColor: 'rgba(201,168,76,0.1)',
  },
  filterText: { color: Colors.textMuted, fontSize: 13 },
  filterTextActive: { color: Colors.accentGold },
  scroll: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  decadeGroup: { marginBottom: Spacing.xl },
  decadeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  decadeCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: Colors.accentGold,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  decadeText: {
    color: Colors.accentGold,
    fontSize: 11,
    fontWeight: '700',
  },
  decadeLabel: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  memoriesContainer: { paddingLeft: Spacing.xl + 8 },
});
