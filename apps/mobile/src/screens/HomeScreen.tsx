/**
 * HomeScreen — the main dashboard after login.
 * Shows vault summary, recent memories, and quick actions.
 */

import React from 'react';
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

// Placeholder data — replaced by API calls
const RECENT_MEMORIES: MemoryCardData[] = [
  {
    id: '1',
    encryptedTitle: "Dad talking about his first job in Kathmandu",
    person: 'Dad',
    year: 1987,
    location: 'Kathmandu, Nepal',
    durationSeconds: 272,
    hasPhoto: true,
    hasAudio: true,
    isAgeLocked: false,
  },
  {
    id: '2',
    encryptedTitle: "Mom's story about the 1990 revolution",
    person: 'Mom',
    year: 1990,
    location: 'Bhaktapur, Nepal',
    durationSeconds: 738,
    hasPhoto: false,
    hasAudio: true,
    isAgeLocked: false,
  },
  {
    id: '3',
    encryptedTitle: 'Letter to my grandchildren — opened in 2050',
    person: 'Dad',
    year: 2025,
    hasPhoto: false,
    hasAudio: true,
    isAgeLocked: true,
  },
];

interface Props {
  navigation: AppNavigation;
}

export function HomeScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good evening, Darsan</Text>
            <Text style={styles.subtitle}>3 memories · 1 family vault</Text>
          </View>
          <TouchableOpacity
            style={styles.avatar}
            onPress={() => navigation.navigate('Settings')}
          >
            <Text style={styles.avatarText}>D</Text>
          </TouchableOpacity>
        </View>

        {/* Record CTA — the most important button in the app */}
        <TouchableOpacity
          style={styles.recordCta}
          onPress={() => navigation.navigate('Record')}
          activeOpacity={0.88}
        >
          <Text style={styles.recordCtaIcon}>🎙</Text>
          <View style={styles.recordCtaText}>
            <Text style={styles.recordCtaTitle}>Record a Memory</Text>
            <Text style={styles.recordCtaSubtitle}>Capture a story before it's forgotten</Text>
          </View>
          <Text style={styles.recordCtaArrow}>→</Text>
        </TouchableOpacity>

        {/* Quick actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => navigation.navigate('Timeline')}
          >
            <Text style={styles.quickActionIcon}>🕰</Text>
            <Text style={styles.quickActionLabel}>Timeline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => navigation.navigate('Family')}
          >
            <Text style={styles.quickActionIcon}>👨‍👩‍👦</Text>
            <Text style={styles.quickActionLabel}>Family</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => navigation.navigate('Upload')}
          >
            <Text style={styles.quickActionIcon}>🖼</Text>
            <Text style={styles.quickActionLabel}>Photos</Text>
          </TouchableOpacity>
        </View>

        {/* Recent memories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Memories</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Timeline')}>
              <Text style={styles.seeAll}>See all →</Text>
            </TouchableOpacity>
          </View>

          {RECENT_MEMORIES.map((memory) => (
            <MemoryCard
              key={memory.id}
              memory={memory}
              onPress={(id) => navigation.navigate('MemoryDetail', { memoryId: id })}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  greeting: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    fontFamily: 'Georgia',
  },
  subtitle: {
    color: Colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#0d0d0d', fontWeight: '700', fontSize: 16 },
  recordCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.accentGold,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  recordCtaIcon: { fontSize: 28 },
  recordCtaText: { flex: 1 },
  recordCtaTitle: { color: '#0d0d0d', fontSize: 15, fontWeight: '700' },
  recordCtaSubtitle: { color: 'rgba(0,0,0,0.6)', fontSize: 12, marginTop: 2 },
  recordCtaArrow: { color: '#0d0d0d', fontSize: 20, fontWeight: '700' },
  quickActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  quickAction: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quickActionIcon: { fontSize: 22 },
  quickActionLabel: { color: Colors.textMuted, fontSize: 12 },
  section: {},
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  seeAll: { color: Colors.accentGold, fontSize: 13 },
});
