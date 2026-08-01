/**
 * NarrationPlayer — prototype AI narration interaction with language selector.
 * The current mobile package does not provide generated narration audio.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Colors, Radius, Spacing } from '../theme';
import { WaveformBar } from './WaveformBar';

const LANGUAGES = [
  { code: 'ne-NP', flag: '🇳🇵', name: 'Nepali' },
  { code: 'en-US', flag: '🇺🇸', name: 'English' },
  { code: 'hi-IN', flag: '🇮🇳', name: 'Hindi' },
  { code: 'es-ES', flag: '🇪🇸', name: 'Spanish' },
  { code: 'fr-FR', flag: '🇫🇷', name: 'French' },
  { code: 'de-DE', flag: '🇩🇪', name: 'German' },
  { code: 'ja-JP', flag: '🇯🇵', name: 'Japanese' },
  { code: 'ko-KR', flag: '🇰🇷', name: 'Korean' },
  { code: 'zh-CN', flag: '🇨🇳', name: 'Chinese' },
  { code: 'ar-SA', flag: '🇸🇦', name: 'Arabic' },
  { code: 'pt-BR', flag: '🇧🇷', name: 'Portuguese' },
  { code: 'ru-RU', flag: '🇷🇺', name: 'Russian' },
  { code: 'it-IT', flag: '🇮🇹', name: 'Italian' },
  { code: 'tr-TR', flag: '🇹🇷', name: 'Turkish' },
  { code: 'vi-VN', flag: '🇻🇳', name: 'Vietnamese' },
  { code: 'th-TH', flag: '🇹🇭', name: 'Thai' },
  { code: 'bn-BD', flag: '🇧🇩', name: 'Bengali' },
  { code: 'ur-PK', flag: '🇵🇰', name: 'Urdu' },
  { code: 'sw-KE', flag: '🇰🇪', name: 'Swahili' },
  { code: 'id-ID', flag: '🇮🇩', name: 'Indonesian' },
] as const;

interface Props {
  memoryId: string;
  onRequestNarration: (memoryId: string, languageCode: string) => Promise<void>;
}

export function NarrationPlayer({ memoryId, onRequestNarration }: Props) {
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  async function handleNarrate() {
    setIsLoading(true);
    try {
      await onRequestNarration(memoryId, selectedLang);
      setIsPlaying(true);
    } finally {
      setIsLoading(false);
    }
  }

  const selectedLangData = LANGUAGES.find((l) => l.code === selectedLang);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🌐 AI Narration Prototype</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>20 target languages</Text>
        </View>
      </View>

      <Text style={styles.description}>
        Preview the target language-selection experience. Model execution and playback are not connected yet.
      </Text>

      {/* Language selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.langScroll}
        contentContainerStyle={styles.langContent}
      >
        {LANGUAGES.map((lang) => (
          <TouchableOpacity
            key={lang.code}
            onPress={() => setSelectedLang(lang.code)}
            style={[
              styles.langPill,
              selectedLang === lang.code && styles.langPillActive,
            ]}
          >
            <Text style={styles.langFlag}>{lang.flag}</Text>
            <Text
              style={[
                styles.langName,
                selectedLang === lang.code && styles.langNameActive,
              ]}
            >
              {lang.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Player / CTA */}
      {isPlaying ? (
        <View style={styles.playing}>
          <WaveformBar isActive color={Colors.accentGold} />
          <Text style={styles.playingText}>
            Narrating in {selectedLangData?.name}...
          </Text>
          <TouchableOpacity onPress={() => setIsPlaying(false)}>
            <Text style={styles.stopText}>Stop</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          onPress={() => { void handleNarrate(); }}
          disabled={isLoading}
          style={[styles.narrateButton, isLoading && { opacity: 0.7 }]}
        >
          {isLoading ? (
            <ActivityIndicator color="#0d0d0d" />
          ) : (
            <Text style={styles.narrateButtonText}>
              🔊 Narrate in {selectedLangData?.flag} {selectedLangData?.name}
            </Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  badge: {
    backgroundColor: 'rgba(201,168,76,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  badgeText: {
    color: Colors.accentGold,
    fontSize: 11,
  },
  description: {
    color: Colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  langScroll: {
    marginHorizontal: -Spacing.md,
  },
  langContent: {
    paddingHorizontal: Spacing.md,
    gap: 6,
    flexDirection: 'row',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  langPillActive: {
    borderColor: Colors.accentGold,
    backgroundColor: 'rgba(201,168,76,0.1)',
  },
  langFlag: {
    fontSize: 14,
  },
  langName: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  langNameActive: {
    color: Colors.accentGold,
  },
  playing: {
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: 'rgba(201,168,76,0.06)',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(201,168,76,0.2)',
  },
  playingText: {
    color: Colors.accentGold,
    fontSize: 13,
    fontWeight: '500',
  },
  stopText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  narrateButton: {
    backgroundColor: Colors.accentGold,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  narrateButtonText: {
    color: '#0d0d0d',
    fontSize: 14,
    fontWeight: '600',
  },
});
